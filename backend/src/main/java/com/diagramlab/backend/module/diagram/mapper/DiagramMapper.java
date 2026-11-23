package com.diagramlab.backend.module.diagram.mapper;

import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramSummaryResponse;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import org.springframework.stereotype.Component;

@Component
public class DiagramMapper {

    public DiagramResponse toResponse(Diagram diagram) {
        return new DiagramResponse(
                diagram.getId(),
                diagram.getName(),
                diagram.getType(),
                diagram.getProject().getId(),
                diagram.getProject().getName(),
                diagram.getContent(),
                diagram.getSchemaVersion(),
                diagram.getCreatedAt(),
                diagram.getUpdatedAt(),
                diagram.getVersion()
        );
    }

    public DiagramSummaryResponse toSummaryResponse(Diagram diagram) {
        return new DiagramSummaryResponse(
                diagram.getId(),
                diagram.getName(),
                diagram.getType(),
                diagram.getProject().getId(),
                diagram.getSchemaVersion(),
                diagram.getCreatedAt(),
                diagram.getUpdatedAt()
        );
    }
}
