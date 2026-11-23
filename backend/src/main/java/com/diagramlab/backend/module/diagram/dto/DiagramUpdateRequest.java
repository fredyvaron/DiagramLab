package com.diagramlab.backend.module.diagram.dto;

import com.diagramlab.backend.module.diagram.entity.DiagramType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DiagramUpdateRequest(

        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 150, message = "El nombre no puede superar 150 caracteres")
        String name,

        @NotNull(message = "El tipo es obligatorio")
        DiagramType type,

        @NotBlank(message = "El contenido es obligatorio")
        String content,

        @Min(value = 1, message = "La versión del esquema debe ser al menos 1")
        Integer schemaVersion,

        @Min(value = 0, message = "La versión esperada no puede ser negativa")
        Long expectedVersion
) {
    public DiagramUpdateRequest(String name, DiagramType type, String content, Integer schemaVersion) {
        this(name, type, content, schemaVersion, null);
    }
}
