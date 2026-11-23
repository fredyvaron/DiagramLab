package com.diagramlab.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.module.version.dto.DiagramVersionSummaryResponse;
import com.diagramlab.backend.module.version.service.DiagramVersionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

@Transactional
class DiagramPersistenceIntegrationTest extends PostgresIntegrationTestSupport {

    private static final String OPTIMISTIC_EMAIL = "optimistic@diagramlab.test";
    private static final String HISTORY_EMAIL = "history@diagramlab.test";

    @Autowired
    private DiagramService diagramService;

    @Autowired
    private DiagramVersionService diagramVersionService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    @WithMockUser(username = OPTIMISTIC_EMAIL, roles = "USER")
    void updateWithStaleExpectedVersionThrowsOptimisticLockingFailure() {
        User owner = persistUser(OPTIMISTIC_EMAIL);
        Project project = persistProject(owner, "Bloqueo optimista");
        Diagram diagram = persistDiagram(project, frontendEnvelope("node-original"));
        long initialVersion = diagram.getVersion();

        DiagramResponse firstUpdate = diagramService.update(diagram.getId(), new DiagramUpdateRequest(
                "Versión intermedia",
                DiagramType.SOFTWARE_ARCHITECTURE,
                frontendEnvelope("node-updated"),
                2,
                initialVersion));

        assertThat(firstUpdate.version()).isEqualTo(initialVersion + 1);

        assertThatThrownBy(() -> diagramService.update(diagram.getId(), new DiagramUpdateRequest(
                "Cambio obsoleto",
                DiagramType.SOFTWARE_ARCHITECTURE,
                frontendEnvelope("node-stale"),
                2,
                initialVersion)))
                .isInstanceOf(OptimisticLockingFailureException.class)
                .hasMessageContaining("se esperaba la versión " + initialVersion);
    }

    @Test
    @WithMockUser(username = HISTORY_EMAIL, roles = "USER")
    void updateRecordsSnapshotAndRestoreRecoversThePreviousContent() {
        String originalContent = frontendEnvelope("node-original");
        User owner = persistUser(HISTORY_EMAIL);
        Project project = persistProject(owner, "Historial");
        Diagram diagram = persistDiagram(project, originalContent);

        DiagramResponse updated = diagramService.update(diagram.getId(), new DiagramUpdateRequest(
                "Versión modificada",
                DiagramType.SOFTWARE_ARCHITECTURE,
                frontendEnvelope("node-updated"),
                2,
                null));

        assertThat(updated.version()).isEqualTo(1L);
        assertThat(updated.content()).isEqualTo(frontendEnvelope("node-updated"));

        List<DiagramVersionSummaryResponse> versions = diagramVersionService.list(diagram.getId());
        assertThat(versions).hasSize(1);
        assertThat(versions.get(0).versionNumber()).isZero();
        assertThat(versions.get(0).name()).isEqualTo("Diagrama original");

        Long snapshotsBeforeRestore = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM diagram_versions WHERE diagram_id = ?", Long.class, diagram.getId());
        assertThat(snapshotsBeforeRestore).isEqualTo(1L);

        DiagramResponse restored = diagramVersionService.restore(diagram.getId(), versions.get(0).id());

        assertThat(restored.name()).isEqualTo("Diagrama original");
        assertThat(restored.content()).isEqualTo(originalContent);
        assertThat(restored.schemaVersion()).isEqualTo(2);

        Diagram reloaded = diagramRepository.findById(diagram.getId()).orElseThrow();
        assertThat(reloaded.getContent()).isEqualTo(originalContent);

        Long snapshotsAfterRestore = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM diagram_versions WHERE diagram_id = ?", Long.class, diagram.getId());
        assertThat(snapshotsAfterRestore).isEqualTo(2L);
    }
}
