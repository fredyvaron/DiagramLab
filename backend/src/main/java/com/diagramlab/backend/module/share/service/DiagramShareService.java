package com.diagramlab.backend.module.share.service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.exception.ForbiddenException;
import com.diagramlab.backend.module.comment.dto.DiagramCommentRequest;
import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.comment.service.DiagramCommentService;
import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.share.dto.ShareCreateRequest;
import com.diagramlab.backend.module.share.dto.ShareResponse;
import com.diagramlab.backend.module.share.entity.DiagramShare;
import com.diagramlab.backend.module.share.entity.ShareRole;
import com.diagramlab.backend.module.share.exception.ExpiredShareException;
import com.diagramlab.backend.module.share.exception.ShareNotFoundException;
import com.diagramlab.backend.module.share.mapper.DiagramShareMapper;
import com.diagramlab.backend.module.share.repository.DiagramShareRepository;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.security.AuthenticatedUser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DiagramShareService {

    private static final SecureRandom TOKEN_RANDOM = new SecureRandom();
    private static final int TOKEN_BYTES = 32;

    private final DiagramShareRepository shareRepository;
    private final DiagramShareMapper shareMapper;
    private final DiagramService diagramService;
    private final DiagramCommentService commentService;
    private final AuthenticatedUser authenticatedUser;
    private final long defaultExpirationDays;

    public DiagramShareService(DiagramShareRepository shareRepository,
                               DiagramShareMapper shareMapper,
                               DiagramService diagramService,
                               DiagramCommentService commentService,
                               AuthenticatedUser authenticatedUser,
                               @Value("${diagramlab.share.default-expiration-days:7}") long defaultExpirationDays) {
        this.shareRepository = shareRepository;
        this.shareMapper = shareMapper;
        this.diagramService = diagramService;
        this.commentService = commentService;
        this.authenticatedUser = authenticatedUser;
        this.defaultExpirationDays = defaultExpirationDays;
    }

    @Transactional
    public ShareResponse create(UUID diagramId, ShareCreateRequest request) {
        Diagram diagram = diagramService.findOwnedDiagram(diagramId);
        User creator = authenticatedUser.currentUser();
        Instant expiresAt = request.expiresAt() != null
                ? request.expiresAt()
                : Instant.now().plus(Duration.ofDays(defaultExpirationDays));
        DiagramShare share = new DiagramShare(
                diagram, generateToken(), request.role(), creator, expiresAt);
        return shareMapper.toResponse(shareRepository.save(share));
    }

    @Transactional(readOnly = true)
    public List<ShareResponse> list(UUID diagramId) {
        diagramService.findOwnedDiagram(diagramId);
        return shareRepository.findByDiagramIdOrderByCreatedAtDesc(diagramId).stream()
                .map(shareMapper::toResponse)
                .toList();
    }

    @Transactional
    public void delete(UUID diagramId, UUID shareId) {
        diagramService.findOwnedDiagram(diagramId);
        DiagramShare share = shareRepository.findByIdAndDiagramId(shareId, diagramId)
                .orElseThrow(ShareNotFoundException::new);
        shareRepository.delete(share);
    }

    @Transactional(readOnly = true)
    public DiagramResponse getSharedDiagram(String token) {
        DiagramShare share = requireValidShare(token);
        return diagramService.getBySharedLink(share.getDiagram().getId());
    }

    @Transactional(readOnly = true)
    public ShareRole getSharedRole(String token) {
        return requireValidShare(token).getRole();
    }

    @Transactional(readOnly = true)
    public List<DiagramCommentResponse> listSharedComments(String token) {
        DiagramShare share = requireValidShare(token);
        return commentService.listForSharedDiagram(share.getDiagram().getId());
    }

    @Transactional
    public DiagramCommentResponse createSharedComment(String token, DiagramCommentRequest request) {
        DiagramShare share = requireRole(token, ShareRole.COMMENTER, ShareRole.EDITOR);
        return commentService.createForSharedDiagram(
                share.getDiagram().getId(), share.getCreatedBy(), request.body());
    }

    @Transactional
    public DiagramResponse updateSharedDiagram(String token, DiagramUpdateRequest request) {
        DiagramShare share = requireRole(token, ShareRole.EDITOR);
        return diagramService.updateShared(
                share.getDiagram().getId(), request, share.getCreatedBy().getId());
    }

    private DiagramShare requireRole(String token, ShareRole... allowedRoles) {
        DiagramShare share = requireValidShare(token);
        for (ShareRole allowed : allowedRoles) {
            if (share.getRole() == allowed) {
                return share;
            }
        }
        throw new ForbiddenException("Tu rol en el enlace compartido no permite esta acción.");
    }

    private DiagramShare requireValidShare(String token) {
        DiagramShare share = shareRepository.findByToken(token)
                .orElseThrow(ShareNotFoundException::new);
        if (share.getExpiresAt() != null && share.getExpiresAt().isBefore(Instant.now())) {
            throw new ExpiredShareException();
        }
        return share;
    }

    private String generateToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        String token;
        do {
            TOKEN_RANDOM.nextBytes(bytes);
            token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        } while (shareRepository.existsByToken(token));
        return token;
    }
}
