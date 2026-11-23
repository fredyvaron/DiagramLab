import { useCallback, useEffect, useState } from "react"
import { Check, MessageSquareText, Trash2, X } from "lucide-react"

import {
  NO_OP_CREDENTIALS,
  createComment,
  createSharedComment,
  deleteComment,
  listComments,
  listSharedComments,
  resolveComment,
  type DiagramCommentResponse,
} from "@/lib/api/collaboration"
import { apiErrorMessage } from "@/lib/api/client"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export interface CommentsPanelProps {
  diagramId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  shareToken?: string | null
  canComment?: boolean
  canManageComments?: boolean
}

const MAX_BODY_LENGTH = 2000

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(date)
}

export function CommentsPanel({
  diagramId,
  open,
  onOpenChange,
  shareToken = null,
  canComment = true,
  canManageComments = true,
}: CommentsPanelProps) {
  const [comments, setComments] = useState<DiagramCommentResponse[]>([])
  const [body, setBody] = useState("")
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [pendingDelete, setPendingDelete] = useState<DiagramCommentResponse | null>(null)

  // The public share endpoints only support listing and creating comments.
  const showManagement = canManageComments && !shareToken

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setComments(
        shareToken
          ? await listSharedComments(shareToken)
          : await listComments(NO_OP_CREDENTIALS, diagramId),
      )
    } catch (cause) {
      setError(apiErrorMessage(cause))
    } finally {
      setLoading(false)
    }
  }, [diagramId, shareToken])

  useEffect(() => {
    if (!open) return
    void load()
  }, [open, load])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = body.trim()
    if (!trimmed) {
      setError("Escribe un comentario antes de enviarlo.")
      return
    }
    if (trimmed.length > MAX_BODY_LENGTH) {
      setError(`El comentario no puede superar ${MAX_BODY_LENGTH} caracteres.`)
      return
    }

    setSubmitting(true)
    setError("")
    try {
      const created = shareToken
        ? await createSharedComment(shareToken, trimmed)
        : await createComment(NO_OP_CREDENTIALS, diagramId, trimmed)
      setComments((current) => [created, ...current])
      setBody("")
    } catch (cause) {
      setError(apiErrorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResolve(comment: DiagramCommentResponse) {
    setError("")
    try {
      const updated = await resolveComment(NO_OP_CREDENTIALS, diagramId, comment.id)
      setComments((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    } catch (cause) {
      setError(apiErrorMessage(cause))
    }
  }

  async function handleDelete(comment: DiagramCommentResponse) {
    setError("")
    try {
      await deleteComment(NO_OP_CREDENTIALS, diagramId, comment.id)
      setComments((current) => current.filter((item) => item.id !== comment.id))
    } catch (cause) {
      setError(apiErrorMessage(cause))
    }
  }

  if (!open) return null

  return (
    <aside
      className="fixed right-0 top-0 z-40 flex h-full w-full max-w-sm flex-col border-l bg-white shadow-2xl"
      role="dialog"
      aria-label="Comentarios del diagrama"
    >
      <header className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Comentarios</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onOpenChange(false)}
          aria-label="Cerrar comentarios"
        >
          <X />
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3" role="list" aria-label="Lista de comentarios">
        {error && (
          <p role="alert" className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        {loading ? (
          <p className="py-6 text-center text-xs text-muted-foreground" role="status">
            Cargando comentarios...
          </p>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-10 text-center text-muted-foreground">
            <MessageSquareText className="h-7 w-7 opacity-60" aria-hidden="true" />
            <p className="text-sm font-medium">Todavía no hay comentarios</p>
            <p className="text-xs">Inicia la conversación sobre este diagrama.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {comments.map((comment) => (
              <li
                key={comment.id}
                role="listitem"
                className={cn(
                  "rounded-lg border p-3",
                  comment.resolved ? "bg-muted/40 opacity-75" : "bg-white",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{comment.authorName || comment.authorEmail}</p>
                    <p className="text-[10px] text-muted-foreground">{formatDate(comment.createdAt)}</p>
                  </div>
                  {comment.resolved && <span className="text-[10px] font-medium text-emerald-600">Resuelto</span>}
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">{comment.body}</p>
                {showManagement && (
                  <div className="mt-2 flex items-center gap-1">
                    {!comment.resolved && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => void handleResolve(comment)}
                        aria-label={`Marcar comentario de ${comment.authorEmail} como resuelto`}
                      >
                        <Check /> Resolver
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                      onClick={() => setPendingDelete(comment)}
                      aria-label={`Eliminar comentario de ${comment.authorEmail}`}
                    >
                      <Trash2 /> Eliminar
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {canComment ? (
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="border-t p-4"
          aria-label="Nuevo comentario"
        >
          <Label htmlFor="collab-comment-body">Nuevo comentario</Label>
          <Textarea
            id="collab-comment-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Escribe tu comentario..."
            maxLength={MAX_BODY_LENGTH}
            className="mt-2"
          />
          <div className="mt-2 flex justify-end">
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Enviando..." : "Comentar"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="border-t p-4 text-xs text-muted-foreground" role="status">
          Tu rol en este enlace solo permite leer el diagrama y los comentarios.
        </p>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(next) => {
          if (!next) setPendingDelete(null)
        }}
        title="Eliminar comentario"
        description="Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        onConfirm={() => {
          if (pendingDelete) void handleDelete(pendingDelete)
        }}
      />
    </aside>
  )
}
