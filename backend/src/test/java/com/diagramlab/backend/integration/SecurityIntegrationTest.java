package com.diagramlab.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import jakarta.servlet.http.Cookie;

import com.diagramlab.backend.module.user.dto.LoginRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

class SecurityIntegrationTest extends PostgresIntegrationTestSupport {

    private static final String PASSWORD = "TestPassword123!";

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @LocalServerPort
    private int port;

    private MockMvc mockMvc;
    private String email;
    private UUID userId;

    @BeforeEach
    void createBcryptUser() {
        email = randomEmail("security");
        userId = persistUser(email, passwordEncoder.encode(PASSWORD)).getId();
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
    }

    @AfterEach
    void removeUser() {
        projectRepository.deleteAll(projectRepository.findByOwnerIdOrderByUpdatedAtDesc(userId));
        userRepository.deleteById(userId);
    }

    @Test
    void anonymousRequestReturnsUnauthorizedProblemJson() throws Exception {
        mockMvc.perform(get("/api/v1/projects"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail")
                        .value("Se requiere autenticación para acceder a este recurso."));
    }

    @Test
    void loginWithBcryptUserReturnsOkAndEstablishesAnAuthenticatedSession() throws Exception {
        MvcResult result = performLogin();

        MockHttpSession session = (MockHttpSession) result.getRequest().getSession(false);
        assertThat(session).as("el login debe crear la sesión HTTP").isNotNull();
        assertThat(session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY))
                .as("la sesión debe contener el contexto de seguridad").isNotNull();
    }

    @Test
    void loginOverHttpSetsJSessionIdCookie() throws Exception {
        HttpRequest request = HttpRequest.newBuilder(
                        URI.create("http://localhost:" + port + "/api/v1/auth/login"))
                .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .POST(HttpRequest.BodyPublishers.ofString(loginJson()))
                .build();

        HttpResponse<String> response = HttpClient.newHttpClient()
                .send(request, HttpResponse.BodyHandlers.ofString());

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().allValues(HttpHeaders.SET_COOKIE))
                .anyMatch(cookie -> cookie.startsWith("JSESSIONID="));
    }

    @Test
    void postProjectWithSessionAndCsrfTokenSucceeds() throws Exception {
        MockHttpSession session = (MockHttpSession) performLogin().getRequest().getSession(false);
        assertThat(session).isNotNull();
        String csrfToken = obtainCsrfToken(session);

        mockMvc.perform(post("/api/v1/projects")
                        .session(session)
                        .cookie(new Cookie("XSRF-TOKEN", csrfToken))
                        .header("X-XSRF-TOKEN", csrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Proyecto con CSRF\",\"description\":\"creado en el test\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Proyecto con CSRF"));
    }

    @Test
    void postProjectWithoutCsrfTokenIsForbidden() throws Exception {
        MockHttpSession session = (MockHttpSession) performLogin().getRequest().getSession(false);
        assertThat(session).isNotNull();

        mockMvc.perform(post("/api/v1/projects")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Proyecto sin token\"}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("No tienes permiso para acceder a este recurso."));
    }

    private MvcResult performLogin() throws Exception {
        return mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andReturn();
    }

    private String obtainCsrfToken(MockHttpSession session) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/auth/csrf").session(session))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("token")
                .asString();
    }

    private String loginJson() {
        return objectMapper.writeValueAsString(new LoginRequest(email, PASSWORD));
    }
}
