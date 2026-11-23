package com.diagramlab.backend.module.share.dto;

import java.time.Instant;
import java.util.UUID;

import com.diagramlab.backend.module.share.entity.ShareRole;

public record ShareResponse(
        UUID id,
        String token,
        ShareRole role,
        String url,
        Instant expiresAt
) {
}
