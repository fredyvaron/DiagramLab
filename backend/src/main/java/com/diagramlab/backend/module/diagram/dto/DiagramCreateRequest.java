package com.diagramlab.backend.module.diagram.dto;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.DiagramType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DiagramCreateRequest(

        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 150, message = "El nombre no puede superar 150 caracteres")
        String name,

        @NotNull(message = "El tipo es obligatorio")
        DiagramType type,

        @NotNull(message = "El proyecto es obligatorio")
        UUID projectId,

        @NotBlank(message = "El contenido es obligatorio")
        String content,

        @Min(value = 1, message = "La versión del esquema debe ser al menos 1")
        Integer schemaVersion
) {
}
