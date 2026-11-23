package com.diagramlab.backend.module.export.dto;

import java.time.Instant;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.export.entity.ExportFormat;

public record ExportPreparationResponse(
        UUID diagramId,
        String name,
        DiagramType type,
        Integer schemaVersion,
        ExportFormat format,
        String content,
        String suggestedFileName,
        Instant preparedAt
) {
}
