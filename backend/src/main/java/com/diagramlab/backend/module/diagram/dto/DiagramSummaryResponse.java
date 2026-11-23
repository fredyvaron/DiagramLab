package com.diagramlab.backend.module.diagram.dto;

import java.time.Instant;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.DiagramType;

public record DiagramSummaryResponse(
        UUID id,
        String name,
        DiagramType type,
        UUID projectId,
        Integer schemaVersion,
        Instant createdAt,
        Instant updatedAt
) {
}
