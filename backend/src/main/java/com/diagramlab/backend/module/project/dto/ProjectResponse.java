package com.diagramlab.backend.module.project.dto;

import java.time.Instant;
import java.util.UUID;

public record ProjectResponse(
        UUID id,
        String name,
        String description,
        UUID ownerId,
        String ownerEmail,
        Instant createdAt,
        Instant updatedAt
) {
}
