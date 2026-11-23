package com.diagramlab.backend.module.version.dto;

import java.time.Instant;
import java.util.UUID;

public record DiagramVersionSummaryResponse(
        UUID id,
        int versionNumber,
        String name,
        Instant createdAt
) {
}
