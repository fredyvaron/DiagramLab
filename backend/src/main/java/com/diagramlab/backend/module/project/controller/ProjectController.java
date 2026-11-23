package com.diagramlab.backend.module.project.controller;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.project.dto.ProjectCreateRequest;
import com.diagramlab.backend.module.project.dto.ProjectResponse;
import com.diagramlab.backend.module.project.service.ProjectService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/projects")
@Tag(name = "Project", description = "Administración de proyectos del usuario autenticado")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Crear proyecto", description = "El propietario se toma del usuario autenticado.")
    public ProjectResponse create(@Valid @RequestBody ProjectCreateRequest request) {
        return projectService.create(request);
    }

    @GetMapping
    @Operation(summary = "Listar mis proyectos",
            description = "Sin page/size devuelve una lista; con ambos devuelve una respuesta paginada.")
    public ResponseEntity<?> listMine(@RequestParam(required = false) Integer page,
                                      @RequestParam(required = false) Integer size) {
        if (page == null && size == null) {
            return ResponseEntity.ok(projectService.listMine());
        }
        return ResponseEntity.ok(projectService.listMine(page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obtener proyecto", description = "Devuelve 404 si no existe y 403 si pertenece a otro usuario.")
    public ProjectResponse getById(@PathVariable UUID id) {
        return projectService.getById(id);
    }
}
