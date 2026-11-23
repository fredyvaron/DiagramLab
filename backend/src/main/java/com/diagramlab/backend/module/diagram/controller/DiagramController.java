package com.diagramlab.backend.module.diagram.controller;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.dto.DiagramCreateRequest;
import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramSummaryResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.project.dto.PagedResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/diagrams")
@Tag(name = "Diagram", description = "Persistencia de documentos de diagrama en JSONB")
public class DiagramController {

    private final DiagramService diagramService;

    public DiagramController(DiagramService diagramService) {
        this.diagramService = diagramService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Crear diagrama", description = "El proyecto debe pertenecer al usuario autenticado.")
    public DiagramResponse create(@Valid @RequestBody DiagramCreateRequest request) {
        return diagramService.create(request);
    }

    @GetMapping
    @Operation(summary = "Listar diagramas de un proyecto",
            description = "Sin page/size devuelve una lista; con ambos devuelve una respuesta paginada.")
    public ResponseEntity<?> listByProject(@RequestParam UUID projectId,
                                           @RequestParam(required = false) Integer page,
                                           @RequestParam(required = false) Integer size) {
        if (page == null && size == null) {
            return ResponseEntity.ok(diagramService.listByProject(projectId));
        }
        return ResponseEntity.ok(diagramService.listByProject(projectId, page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obtener diagrama", description = "Devuelve el documento completo almacenado en JSONB.")
    public DiagramResponse getById(@PathVariable UUID id) {
        return diagramService.getById(id);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Actualizar diagrama",
            description = "Reemplaza nombre, tipo, contenido y versión del esquema. "
                    + "Si se envía expectedVersion debe coincidir con la versión actual.")
    public DiagramResponse update(@PathVariable UUID id, @Valid @RequestBody DiagramUpdateRequest request) {
        return diagramService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Eliminar diagrama")
    public void delete(@PathVariable UUID id) {
        diagramService.delete(id);
    }
}
