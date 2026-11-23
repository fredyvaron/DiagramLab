package com.diagramlab.backend.module.comment.dto;

import java.time.Instant;
import java.util.UUID;

public record DiagramCommentResponse(
        UUID id,
        UUID diagramId,
        UUID authorId,
        String authorName,
        String authorEmail,
        String body,
        boolean resolved,
        Instant createdAt
) {
}
