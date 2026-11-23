package com.diagramlab.backend.module.comment.service;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.exception.ForbiddenException;
import com.diagramlab.backend.module.comment.dto.DiagramCommentRequest;
import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.comment.entity.DiagramComment;
import com.diagramlab.backend.module.comment.exception.CommentNotFoundException;
import com.diagramlab.backend.module.comment.mapper.DiagramCommentMapper;
import com.diagramlab.backend.module.comment.repository.DiagramCommentRepository;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DiagramCommentService {

    private final DiagramCommentRepository commentRepository;
    private final DiagramCommentMapper commentMapper;
    private final DiagramService diagramService;
    private final AuthenticatedUser authenticatedUser;

    public DiagramCommentService(DiagramCommentRepository commentRepository,
                                 DiagramCommentMapper commentMapper,
                                 DiagramService diagramService,
                                 AuthenticatedUser authenticatedUser) {
        this.commentRepository = commentRepository;
        this.commentMapper = commentMapper;
        this.diagramService = diagramService;
        this.authenticatedUser = authenticatedUser;
    }

    @Transactional(readOnly = true)
    public List<DiagramCommentResponse> list(UUID diagramId) {
        diagramService.findOwnedDiagram(diagramId);
        return findComments(diagramId);
    }

    @Transactional(readOnly = true)
    public List<DiagramCommentResponse> listForSharedDiagram(UUID diagramId) {
        diagramService.findDiagram(diagramId);
        return findComments(diagramId);
    }

    @Transactional
    public DiagramCommentResponse create(UUID diagramId, DiagramCommentRequest request) {
        Diagram diagram = diagramService.findOwnedDiagram(diagramId);
        return saveComment(diagram, authenticatedUser.currentUser(), request.body().trim());
    }

    @Transactional
    public DiagramCommentResponse createForSharedDiagram(UUID diagramId, User author, String body) {
        Diagram diagram = diagramService.findDiagram(diagramId);
        return saveComment(diagram, author, body.trim());
    }

    @Transactional
    public DiagramCommentResponse resolve(UUID diagramId, UUID commentId) {
        diagramService.findOwnedDiagram(diagramId);
        DiagramComment comment = findComment(diagramId, commentId);
        comment.resolve();
        return commentMapper.toResponse(commentRepository.save(comment));
    }

    @Transactional
    public void delete(UUID diagramId, UUID commentId) {
        Diagram diagram = diagramService.findOwnedDiagram(diagramId);
        DiagramComment comment = findComment(diagramId, commentId);
        User currentUser = authenticatedUser.currentUser();
        boolean isAuthor = comment.getAuthor().getId().equals(currentUser.getId());
        boolean isOwner = diagram.getProject().getOwner().getId().equals(currentUser.getId());
        if (!isAuthor && !isOwner) {
            throw new ForbiddenException("Solo el autor o el propietario del diagrama pueden eliminar el comentario.");
        }
        commentRepository.delete(comment);
    }

    private List<DiagramCommentResponse> findComments(UUID diagramId) {
        return commentRepository.findByDiagramIdOrderByCreatedAtDesc(diagramId).stream()
                .map(commentMapper::toResponse)
                .toList();
    }

    private DiagramCommentResponse saveComment(Diagram diagram, User author, String body) {
        DiagramComment comment = new DiagramComment(diagram, author, body);
        return commentMapper.toResponse(commentRepository.save(comment));
    }

    private DiagramComment findComment(UUID diagramId, UUID commentId) {
        return commentRepository.findByIdAndDiagramId(commentId, diagramId)
                .orElseThrow(() -> new CommentNotFoundException(commentId));
    }
}
