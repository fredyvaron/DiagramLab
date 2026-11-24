package com.diagramlab.backend.module.version.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

class DiagramVersionMigrationTest {

    private static final String MIGRATION_RESOURCE = "db/migration/V3__unique_diagram_versions.sql";

    // Comprobación estática del script: la validación real contra PostgreSQL está en
    // DiagramVersionUniquenessIntegrationTest.
    @Test
    void migrationScriptDeduplicatesHistoricalRowsAndAddsUniqueConstraint() throws IOException {
        String script;
        try (InputStream resource = getClass().getClassLoader().getResourceAsStream(MIGRATION_RESOURCE)) {
            assertThat(resource).as("El recurso de migración V3 debe estar en el classpath").isNotNull();
            script = new String(resource.readAllBytes(), StandardCharsets.UTF_8);
        }

        assertThat(script)
                .contains("ROW_NUMBER() OVER")
                .contains("PARTITION BY diagram_id, version_number")
                .contains("ORDER BY created_at DESC, id DESC")
                .contains("DELETE FROM diagram_versions")
                .contains("rn > 1")
                .contains("ADD CONSTRAINT uq_diagram_versions_diagram_version")
                .contains("UNIQUE (diagram_id, version_number)");
    }
}
