package com.diagramlab.backend.module.export.dto;

import com.diagramlab.backend.module.export.entity.ExportFormat;
import jakarta.validation.constraints.NotNull;

public record ExportPreparationRequest(

        @NotNull(message = "El formato es obligatorio")
        ExportFormat format
) {
}
