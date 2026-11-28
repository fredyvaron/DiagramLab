import { expect, request, test as base } from "@playwright/test"

import {
  API_BASE_URL,
  type AuthenticatedApi,
  createAuthenticatedApiContext,
  createProjectAndDiagram,
  createShare,
  createTestUser,
  expectConflictMessage,
  loginViaUi,
  openSharedDiagram,
  registerUser,
  type TestUser,
} from "./helpers"

interface E2eFixtures {
  user: TestUser
  api: AuthenticatedApi
}

const test = base.extend<E2eFixtures>({
  user: async ({}, use) => {
    const user = createTestUser()
    const registrationApi = await request.newContext({ baseURL: API_BASE_URL })
    try {
      await registerUser(registrationApi, user)
    } finally {
      await registrationApi.dispose()
    }
    await use(user)
  },
  api: async ({ user }, use) => {
    const api = await createAuthenticatedApiContext(user)
    await use(api)
    await api.dispose()
  },
})

test.describe("registro y login", () => {
  test("registro por API y login desde la UI abre el dashboard", async ({ page, user }) => {
    await loginViaUi(page, user)

    await expect(page).toHaveURL(/\/dashboard\/?$/)
    await expect(page.getByRole("heading", { name: "Proyectos recientes" })).toBeVisible()
    await expect(page.getByTestId("load-test-evidence")).toBeVisible()
  })
})

test.describe("crear diagrama y autosave", () => {
  test("el nombre cambiado se guarda en la API y sobrevive a la recarga", async ({ page, user, api }) => {
    await loginViaUi(page, user)
    const { diagram } = await createProjectAndDiagram(api, `Autosave ${Date.now()}`)

    await page.goto(`/editor/${diagram.id}`)
    await expect(page.locator("[data-diagram-canvas]")).toBeVisible()

    const nameInput = page.getByLabel("Nombre del diagrama")
    await expect(nameInput).toHaveValue(diagram.name)

    const newName = `Autosave E2E ${Date.now()}`
    await nameInput.fill(newName)
    await expect(page.getByText("Cambios sin guardar")).toBeVisible()
    await expect(page.getByText("Guardado en la API", { exact: true })).toBeVisible()

    await page.reload()
    await expect(page.locator("[data-diagram-canvas]")).toBeVisible()
    await expect(nameInput).toHaveValue(newName)
  })
})

test.describe("compartir con 3 roles", () => {
  test("VIEWER, COMMENTER y EDITOR acceden con sus permisos", async ({ browser, api }) => {
    const { diagram } = await createProjectAndDiagram(api, `Roles ${Date.now()}`)
    const shares = {
      VIEWER: await createShare(api, diagram.id, "VIEWER"),
      COMMENTER: await createShare(api, diagram.id, "COMMENTER"),
      EDITOR: await createShare(api, diagram.id, "EDITOR"),
    }

    for (const role of ["VIEWER", "COMMENTER", "EDITOR"] as const) {
      await test.step(`enlace con rol ${role}`, async () => {
        const share = shares[role]
        const token = share.token
        const { context, page } = await openSharedDiagram(browser, share.url)

        try {
          const roleResponse = await api.get(`/api/v1/shared/${token}/role`)
          expect(await roleResponse.json()).toEqual({ role })

          if (role === "VIEWER") {
            await expect(page.getByLabel("Compartir")).toHaveCount(0)
            await expect(page.getByLabel("Comentarios")).toHaveCount(0)
            await expect(page.getByRole("button", { name: "Guardar" })).toBeDisabled()
            return
          }

          if (role === "COMMENTER") {
            await expect(page.getByLabel("Comentarios")).toBeVisible()
            await expect(page.getByRole("button", { name: "Guardar" })).toBeDisabled()

            const commentBody = `Comentario E2E ${Date.now()}`
            await page.getByLabel("Comentarios").click()
            await page.locator("#collab-comment-body").fill(commentBody)
            await page.getByRole("button", { name: "Comentar", exact: true }).click()
            await expect(page.getByText(commentBody)).toBeVisible()

            await expect
              .poll(async () => {
                const commentsResponse = await api.get(`/api/v1/shared/${token}/comments`)
                return JSON.stringify(await commentsResponse.json())
              })
              .toContain(commentBody)
            return
          }

          const newName = `Editor E2E ${Date.now()}`
          await page.getByLabel("Nombre del diagrama").fill(newName)
          await page.getByRole("button", { name: "Guardar" }).click()
          await expect(page.getByText("Guardado en la API", { exact: true })).toBeVisible()

          const diagramResponse = await api.get(`/api/v1/shared/${token}/diagram`)
          expect((await diagramResponse.json()).name).toBe(newName)
        } finally {
          await context.close()
        }
      })
    }
  })
})

test.describe("compatibilidad de enlaces", () => {
  test("un enlace antiguo con ?share= sigue abriendo el editor", async ({ browser, api }) => {
    const { diagram } = await createProjectAndDiagram(api, `Legacy ${Date.now()}`)
    const share = await createShare(api, diagram.id, "VIEWER")
    const { context, page } = await openSharedDiagram(browser, share.url, { useLegacyQuery: true })
    try {
      await expect(page.getByRole("button", { name: "Guardar" })).toBeDisabled()
      expect(page.url()).toContain("share=")
    } finally {
      await context.close()
    }
  })
})

test.describe("conflicto de versión", () => {
  test("un guardado con versión obsoleta muestra el aviso de conflicto", async ({ browser, api }) => {
    const { diagram } = await createProjectAndDiagram(api, `Conflicto ${Date.now()}`)
    const share = await createShare(api, diagram.id, "EDITOR")

    const { context: contextA, page: pageA } = await openSharedDiagram(browser, share.url, {
      disableRealtime: true,
    })
    const { context: contextB, page: pageB } = await openSharedDiagram(browser, share.url, {
      disableRealtime: true,
    })

    try {
      const nameA = `Guardado por A ${Date.now()}`
      await pageA.getByLabel("Nombre del diagrama").fill(nameA)
      await pageA.getByRole("button", { name: "Guardar" }).click()
      await expect
        .poll(async () => {
          const response = await api.get(`/api/v1/diagrams/${diagram.id}`)
          return (await response.json()).name as string
        })
        .toBe(nameA)

      const nameB = `Guardado por B ${Date.now()}`
      await pageB.getByLabel("Nombre del diagrama").fill(nameB)
      await pageB.getByRole("button", { name: "Guardar" }).click()
      await expectConflictMessage(pageB)

      const finalResponse = await api.get(`/api/v1/diagrams/${diagram.id}`)
      expect((await finalResponse.json()).name).toBe(nameA)
    } finally {
      await contextA.close()
      await contextB.close()
    }
  })
})

test.describe("export y auditoría", () => {
  test("descarga el informe de auditoría y el documento JSON", async ({ page, user, api }) => {
    await loginViaUi(page, user)
    const { diagram } = await createProjectAndDiagram(api, `Export ${Date.now()}`)

    await page.goto(`/editor/${diagram.id}`)
    await expect(page.locator("[data-diagram-canvas]")).toBeVisible()

    await page.getByRole("button", { name: "Auditoría" }).click()
    const auditDialog = page.getByRole("dialog", { name: "Exportar diagrama" })
    await expect(auditDialog).toBeVisible()
    await expect(auditDialog.getByRole("button", { name: /Auditoría/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    )

    const reviewDownloadPromise = page.waitForEvent("download")
    await auditDialog.getByRole("button", { name: "Exportar", exact: true }).click()
    const reviewDownload = await reviewDownloadPromise
    expect(reviewDownload.suggestedFilename()).toMatch(/\.md$/)

    await page.getByRole("button", { name: "Exportar", exact: true }).click()
    const exportDialog = page.getByRole("dialog", { name: "Exportar diagrama" })
    await expect(exportDialog).toBeVisible()
    await exportDialog.getByRole("button", { name: /JSON/ }).click()

    const jsonDownloadPromise = page.waitForEvent("download")
    await exportDialog.getByRole("button", { name: "Exportar", exact: true }).click()
    const jsonDownload = await jsonDownloadPromise
    expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/)
  })
})
