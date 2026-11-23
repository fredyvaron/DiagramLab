package com.diagramlab.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

import java.util.List;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.service.DiagramContentValidator;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.user.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

class FlywaySchemaIntegrationTest extends PostgresIntegrationTestSupport {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DiagramContentValidator contentValidator;

    @Test
    void flywayAppliesV1AndV2AndCreatesTheExpectedSchema() {
        List<String> tables = jdbcTemplate.queryForList("""
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = current_schema()
                """, String.class);

        assertThat(tables).contains(
                "users", "projects", "diagrams",
                "diagram_versions", "diagram_comments", "diagram_shares");

        String contentType = jdbcTemplate.queryForObject("""
                SELECT data_type
                FROM information_schema.columns
                WHERE table_schema = current_schema()
                  AND table_name = 'diagrams'
                  AND column_name = 'content'
                """, String.class);
        assertThat(contentType).isEqualTo("jsonb");

        List<String> appliedMigrations = jdbcTemplate.queryForList("""
                SELECT version FROM flyway_schema_history WHERE success = true ORDER BY installed_rank
                """, String.class);
        assertThat(appliedMigrations).contains("1", "2");
    }

    @Test
    @Transactional
    void diagramContentRoundTripsAsAJsonObjectNotAnEscapedString() throws Exception {
        User owner = persistUser(randomEmail("jsonb"));
        Project project = persistProject(owner, "JSONB");
        String content = frontendEnvelope("node-jsonb");
        Diagram diagram = persistDiagram(project, content);

        flushAndClear();

        String rawContent = jdbcTemplate.queryForObject(
                "SELECT content FROM diagrams WHERE id = ?", String.class, diagram.getId());
        assertThat(rawContent).as("la columna jsonb debe contener el JSON sin comillas envolventes")
                .isNotNull()
                .startsWith("{");

        JsonNode fromDatabase = objectMapper.readTree(rawContent);
        assertThat(fromDatabase.isObject()).isTrue();
        assertThat(fromDatabase.path("version").asInt()).isEqualTo(1);
        assertThat(fromDatabase.path("schemaVersion").asInt()).isEqualTo(2);
        assertThat(fromDatabase.path("snapshot").path("nodes").get(0).path("id").asString())
                .isEqualTo("node-jsonb");

        Diagram reloaded = diagramRepository.findById(diagram.getId()).orElseThrow();
        String entityContent = reloaded.getContent();
        assertThat(entityContent).as("JPA no debe devolver el JSON como una cadena escapada")
                .startsWith("{")
                .doesNotStartWith("\"");

        JsonNode fromEntity = objectMapper.readTree(entityContent);
        assertThat(fromEntity.isObject()).isTrue();
        assertThat(fromEntity).isEqualTo(fromDatabase);
        assertDoesNotThrow(() -> contentValidator.validate(entityContent));
    }
}
