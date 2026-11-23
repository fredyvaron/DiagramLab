package com.diagramlab.backend.module.share.controller;

import java.util.List;

import com.diagramlab.backend.module.comment.dto.DiagramCommentRequest;
import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.share.dto.SharedRoleResponse;
import com.diagramlab.backend.module.share.exception.ExpiredShareException;
import com.diagramlab.backend.module.share.service.DiagramShareService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/shared/{token}")
@Tag(name = "Shared diagrams", description = "Acceso público mediante enlaces compartidos")
public class PublicShareController {

    private final DiagramShareService shareService;

    public PublicShareController(DiagramShareService shareService) {
        this.shareService = shareService;
    }

    @GetMapping("/diagram")
    @Operation(summary = "Obtener diagrama compartido", description = "Acceso de solo lectura mediante token.")
    public ResponseEntity<DiagramResponse> getDiagram(@PathVariable String token) {
        return noStore(shareService.getSharedDiagram(token));
    }

    @GetMapping("/role")
    @Operation(summary = "Obtener el rol del enlace compartido",
            description = "Devuelve VIEWER, COMMENTER o EDITOR según el token.")
    public ResponseEntity<SharedRoleResponse> getRole(@PathVariable String token) {
        return noStore(new SharedRoleResponse(shareService.getSharedRole(token)));
    }

    @GetMapping("/comments")
    @Operation(summary = "Listar comentarios del diagrama compartido")
    public ResponseEntity<List<DiagramCommentResponse>> listComments(@PathVariable String token) {
        return noStore(shareService.listSharedComments(token));
    }

    @PostMapping("/comments")
    @Operation(summary = "Comentar un diagrama compartido",
            description = "Requiere rol COMMENTER o EDITOR.")
    public ResponseEntity<DiagramCommentResponse> createComment(@PathVariable String token,
                                                                @Valid @RequestBody DiagramCommentRequest request) {
        return noStore(shareService.createSharedComment(token, request));
    }

    @PutMapping("/diagram")
    @Operation(summary = "Actualizar un diagrama compartido",
            description = "Requiere rol EDITOR. Admite expectedVersion opcional.")
    public ResponseEntity<DiagramResponse> updateDiagram(@PathVariable String token,
                                                         @Valid @RequestBody DiagramUpdateRequest request) {
        return noStore(shareService.updateSharedDiagram(token, request));
    }

    @ExceptionHandler(ExpiredShareException.class)
    ResponseEntity<ProblemDetail> handleExpiredShare(ExpiredShareException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, exception.getMessage());
        problem.setTitle(HttpStatus.FORBIDDEN.getReasonPhrase());
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .cacheControl(CacheControl.noStore())
                .body(problem);
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(body);
    }
}
