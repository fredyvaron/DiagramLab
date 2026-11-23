package com.diagramlab.backend.module.share.dto;

import java.time.Instant;

import com.diagramlab.backend.module.share.entity.ShareRole;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;

public record ShareCreateRequest(

        @NotNull(message = "El rol es obligatorio")
        ShareRole role,

        @Future(message = "La fecha de expiración debe ser futura")
        Instant expiresAt
) {
}
