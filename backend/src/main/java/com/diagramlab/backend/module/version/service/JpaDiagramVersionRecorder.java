package com.diagramlab.backend.module.version.service;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.service.DiagramVersionRecorder;
import com.diagramlab.backend.module.version.entity.DiagramVersion;
import com.diagramlab.backend.module.version.repository.DiagramVersionRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaDiagramVersionRecorder implements DiagramVersionRecorder {

    static final int MAX_VERSIONS_PER_DIAGRAM = 20;

    private final DiagramVersionRepository versionRepository;

    public JpaDiagramVersionRecorder(DiagramVersionRepository versionRepository) {
        this.versionRepository = versionRepository;
    }

    @Override
    @Transactional
    public void record(Diagram diagram, UUID actorId) {
        int versionNumber = Math.toIntExact(diagram.getVersion());
        if (versionRepository.existsByDiagramIdAndVersionNumber(diagram.getId(), versionNumber)) {
            return;
        }

        DiagramVersion snapshot = new DiagramVersion(
                diagram,
                versionNumber,
                diagram.getName(),
                diagram.getType(),
                diagram.getContent(),
                diagram.getSchemaVersion(),
                actorId
        );
        versionRepository.save(snapshot);

        List<DiagramVersion> versions = versionRepository.findByDiagramIdOrderByVersionNumberDesc(diagram.getId());
        if (versions.size() > MAX_VERSIONS_PER_DIAGRAM) {
            versionRepository.deleteAll(versions.subList(MAX_VERSIONS_PER_DIAGRAM, versions.size()));
        }
    }
}
