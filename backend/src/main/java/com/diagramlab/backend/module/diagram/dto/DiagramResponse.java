package com.diagramlab.backend.module.diagram.dto;

import java.time.Instant;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.DiagramType;

public record DiagramResponse(
        UUID id,
        String name,
        DiagramType type,
        UUID projectId,
        String projectName,
        String content,
        Integer schemaVersion,
        Instant createdAt,
        Instant updatedAt,
        long version
) {
    public DiagramResponse(UUID id, String name, DiagramType type, UUID projectId, String projectName,
                           String content, Integer schemaVersion, Instant createdAt, Instant updatedAt) {
        this(id, name, type, projectId, projectName, content, schemaVersion, createdAt, updatedAt, 0L);
    }
}
