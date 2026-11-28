package com.diagramlab.backend.integration;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.diagram.repository.DiagramRepository;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.project.repository.ProjectRepository;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.module.user.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.ObjectMapper;

/**
 * Base común para las pruebas de integración reales contra PostgreSQL.
 * Si Docker no está disponible, JUnit omite todas las clases que extienden esta base.
 *
 * <p>El contenedor se arranca una sola vez para toda la JVM. Con {@code @Container} estático
 * Testcontainers lo reiniciaba antes de cada clase y el contexto de Spring reutilizaba la URL
 * JDBC del primer puerto asignado, que ya no existía.</p>
 */
@Testcontainers(disabledWithoutDocker = true)
@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public abstract class PostgresIntegrationTestSupport {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
            .withDatabaseName("diagramlab_test")
            .withUsername("diagramlab_test")
            .withPassword("testcontainer_only");

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) {
        if (!POSTGRES.isRunning()) {
            POSTGRES.start();
        }
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.datasource.driver-class-name", POSTGRES::getDriverClassName);
    }

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected UserRepository userRepository;

    @Autowired
    protected ProjectRepository projectRepository;

    @Autowired
    protected DiagramRepository diagramRepository;

    @PersistenceContext
    protected EntityManager entityManager;

    protected User persistUser(String email) {
        return persistUser(email, "no-login-required");
    }

    protected User persistUser(String email, String encodedPassword) {
        return userRepository.saveAndFlush(new User("Usuario de prueba", email, encodedPassword));
    }

    protected Project persistProject(User owner, String name) {
        return projectRepository.saveAndFlush(new Project(name, "Proyecto de prueba", owner));
    }

    protected Diagram persistDiagram(Project project, String content) {
        return diagramRepository.saveAndFlush(new Diagram(
                "Diagrama original", DiagramType.SOFTWARE_ARCHITECTURE, project, content, 2));
    }

    protected void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    /**
     * Reproduce el envelope que produce el serializer del frontend
     * (frontend/src/features/diagram/serialization.ts): version, schemaVersion, id,
     * engine, fechas y un snapshot con nodes, edges y viewport.
     */
    protected static String frontendEnvelope(String nodeId) {
        return """
                {
                  "version": 1,
                  "schemaVersion": 2,
                  "id": "7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40",
                  "engine": "SOFTWARE_ARCHITECTURE",
                  "name": "Arquitectura",
                  "createdAt": "2026-11-22T10:00:00.000Z",
                  "updatedAt": "2026-11-22T10:00:00.000Z",
                  "savedAt": "2026-11-22T10:00:00.000Z",
                  "snapshot": {
                    "nodes": [
                      {"id": "%s", "type": "service", "position": {"x": 0, "y": 0}, "data": {}}
                    ],
                    "edges": [],
                    "viewport": {"x": 12, "y": 34, "zoom": 1}
                  }
                }
                """.formatted(nodeId);
    }

    protected static String randomEmail(String prefix) {
        return prefix + "-" + UUID.randomUUID() + "@example.test";
    }
}
