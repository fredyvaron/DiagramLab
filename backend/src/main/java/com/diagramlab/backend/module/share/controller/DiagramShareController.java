package com.diagramlab.backend.module.share.controller;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.share.dto.ShareCreateRequest;
import com.diagramlab.backend.module.share.dto.ShareResponse;
import com.diagramlab.backend.module.share.service.DiagramShareService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/diagrams/{diagramId}/shares")
@Tag(name = "Diagram shares", description = "Enlaces compartidos con roles")
public class DiagramShareController {

    private final DiagramShareService shareService;

    public DiagramShareController(DiagramShareService shareService) {
        this.shareService = shareService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Crear enlace compartido", description = "El diagrama debe pertenecer al usuario autenticado.")
    public ShareResponse create(@PathVariable UUID diagramId,
                                @Valid @RequestBody ShareCreateRequest request) {
        return shareService.create(diagramId, request);
    }

    @GetMapping
    @Operation(summary = "Listar enlaces compartidos")
    public List<ShareResponse> list(@PathVariable UUID diagramId) {
        return shareService.list(diagramId);
    }

    @DeleteMapping("/{shareId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revocar enlace compartido")
    public void delete(@PathVariable UUID diagramId, @PathVariable UUID shareId) {
        shareService.delete(diagramId, shareId);
    }
}
