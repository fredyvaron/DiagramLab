package com.diagramlab.backend.module.export.controller;

import java.util.UUID;

import com.diagramlab.backend.module.export.dto.ExportPreparationRequest;
import com.diagramlab.backend.module.export.dto.ExportPreparationResponse;
import com.diagramlab.backend.module.export.service.ExportService;
import com.diagramlab.backend.module.export.service.SvgExportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/diagrams/{diagramId}/export")
@Tag(name = "Export", description = "Preparación y generación vectorial de diagramas")
public class ExportController {

    private final ExportService exportService;
    private final SvgExportService svgExportService;

    public ExportController(ExportService exportService, SvgExportService svgExportService) {
        this.exportService = exportService;
        this.svgExportService = svgExportService;
    }

    @PostMapping
    @Operation(
            summary = "Preparar exportación",
            description = "Valida la propiedad del diagrama y devuelve el documento canónico y un nombre de archivo sugerido."
    )
    public ExportPreparationResponse prepare(@PathVariable UUID diagramId,
                                             @Valid @RequestBody ExportPreparationRequest request) {
        return exportService.prepare(diagramId, request);
    }

    @GetMapping(value = "/svg", produces = "image/svg+xml")
    @Operation(
            summary = "Exportar a SVG",
            description = "Genera un SVG vectorial a partir del contenido JSONB. Fondo transparent o white."
    )
    public ResponseEntity<String> exportSvg(@PathVariable UUID diagramId,
                                            @RequestParam(name = "background", required = false,
                                                    defaultValue = "transparent") String background) {
        String svg = svgExportService.exportSvg(diagramId, background);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("image/svg+xml"))
                .body(svg);
    }
}
