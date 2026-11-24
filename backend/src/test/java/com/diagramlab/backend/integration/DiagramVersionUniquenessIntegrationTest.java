package com.diagramlab.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.module.version.entity.DiagramVersion;
import com.diagramlab.backend.module.version.repository.DiagramVersionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

@Transactional
class DiagramVersionUniquenessIntegrationTest extends PostgresIntegrationTestSupport {

    @Autowired
    private DiagramVersionRepository versionRepository;

    @Test
    void duplicateDiagramVersionNumberIsRejectedByTheDatabaseConstraint() {
        User owner = persistUser(randomEmail("version-unica"));
        Project project = persistProject(owner, "Unicidad de versiones");
        Diagram diagram = persistDiagram(project, frontendEnvelope("node-original"));

        versionRepository.saveAndFlush(new DiagramVersion(
                diagram, 0, "Versión inicial", DiagramType.SOFTWARE_ARCHITECTURE,
                frontendEnvelope("node-original"), 2, owner.getId()));
        flushAndClear();

        Diagram reloaded = diagramRepository.findById(diagram.getId()).orElseThrow();
        DiagramVersion duplicate = new DiagramVersion(
                reloaded, 0, "Versión duplicada", DiagramType.SOFTWARE_ARCHITECTURE,
                frontendEnvelope("node-duplicado"), 2, owner.getId());

        assertThatThrownBy(() -> versionRepository.saveAndFlush(duplicate))
                .isInstanceOfSatisfying(DataIntegrityViolationException.class, exception ->
                        assertThat(exception.getMostSpecificCause().getMessage())
                                .as("el fallo debe proceder de la restricción creada por V3")
                                .contains("uq_diagram_versions_diagram_version"));
    }
}
