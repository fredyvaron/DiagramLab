package com.diagramlab.backend.module.version.service;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.version.dto.DiagramVersionSummaryResponse;
import com.diagramlab.backend.module.version.entity.DiagramVersion;
import com.diagramlab.backend.module.version.exception.DiagramVersionNotFoundException;
import com.diagramlab.backend.module.version.mapper.DiagramVersionMapper;
import com.diagramlab.backend.module.version.repository.DiagramVersionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DiagramVersionService {

    private final DiagramVersionRepository versionRepository;
    private final DiagramVersionMapper versionMapper;
    private final DiagramService diagramService;

    public DiagramVersionService(DiagramVersionRepository versionRepository,
                                 DiagramVersionMapper versionMapper,
                                 DiagramService diagramService) {
        this.versionRepository = versionRepository;
        this.versionMapper = versionMapper;
        this.diagramService = diagramService;
    }

    @Transactional(readOnly = true)
    public List<DiagramVersionSummaryResponse> list(UUID diagramId) {
        diagramService.findOwnedDiagram(diagramId);
        return versionRepository.findByDiagramIdOrderByVersionNumberDesc(diagramId).stream()
                .map(versionMapper::toSummaryResponse)
                .toList();
    }

    @Transactional
    public DiagramResponse restore(UUID diagramId, UUID versionId) {
        diagramService.findOwnedDiagram(diagramId);
        DiagramVersion snapshot = versionRepository.findByIdAndDiagramId(versionId, diagramId)
                .orElseThrow(() -> new DiagramVersionNotFoundException(versionId));
        return diagramService.update(diagramId, new DiagramUpdateRequest(
                snapshot.getName(),
                snapshot.getType(),
                snapshot.getContent(),
                snapshot.getSchemaVersion(),
                null
        ));
    }
}
