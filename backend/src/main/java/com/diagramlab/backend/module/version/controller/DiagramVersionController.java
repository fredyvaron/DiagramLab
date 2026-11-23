package com.diagramlab.backend.module.version.controller;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.version.dto.DiagramVersionSummaryResponse;
import com.diagramlab.backend.module.version.service.DiagramVersionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/diagrams/{diagramId}/versions")
@Tag(name = "Diagram versions", description = "Historial de versiones de los diagramas")
public class DiagramVersionController {

    private final DiagramVersionService versionService;

    public DiagramVersionController(DiagramVersionService versionService) {
        this.versionService = versionService;
    }

    @GetMapping
    @Operation(summary = "Listar versiones", description = "Devuelve los resúmenes de hasta 20 versiones guardadas.")
    public List<DiagramVersionSummaryResponse> list(@PathVariable UUID diagramId) {
        return versionService.list(diagramId);
    }

    @PostMapping("/{versionId}/restore")
    @Operation(summary = "Restaurar versión",
            description = "Aplica el contenido de una versión anterior y guarda un snapshot del estado previo.")
    public DiagramResponse restore(@PathVariable UUID diagramId, @PathVariable UUID versionId) {
        return versionService.restore(diagramId, versionId);
    }
}
