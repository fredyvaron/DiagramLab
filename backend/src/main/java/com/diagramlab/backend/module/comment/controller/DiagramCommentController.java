package com.diagramlab.backend.module.comment.controller;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.comment.dto.DiagramCommentRequest;
import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.comment.service.DiagramCommentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/diagrams/{diagramId}/comments")
@Tag(name = "Diagram comments", description = "Comentarios de los diagramas")
public class DiagramCommentController {

    private final DiagramCommentService commentService;

    public DiagramCommentController(DiagramCommentService commentService) {
        this.commentService = commentService;
    }

    @GetMapping
    @Operation(summary = "Listar comentarios", description = "Incluye el nombre y correo del autor.")
    public List<DiagramCommentResponse> list(@PathVariable UUID diagramId) {
        return commentService.list(diagramId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Crear comentario")
    public DiagramCommentResponse create(@PathVariable UUID diagramId,
                                         @Valid @RequestBody DiagramCommentRequest request) {
        return commentService.create(diagramId, request);
    }

    @PatchMapping("/{commentId}/resolve")
    @Operation(summary = "Marcar comentario como resuelto")
    public DiagramCommentResponse resolve(@PathVariable UUID diagramId, @PathVariable UUID commentId) {
        return commentService.resolve(diagramId, commentId);
    }

    @DeleteMapping("/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Eliminar comentario", description = "Solo el autor o el propietario del diagrama.")
    public void delete(@PathVariable UUID diagramId, @PathVariable UUID commentId) {
        commentService.delete(diagramId, commentId);
    }
}
