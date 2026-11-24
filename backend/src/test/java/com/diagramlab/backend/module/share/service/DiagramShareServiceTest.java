package com.diagramlab.backend.module.share.service;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.exception.ForbiddenException;
import com.diagramlab.backend.module.comment.dto.DiagramCommentRequest;
import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.comment.service.DiagramCommentService;
import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DiagramShareServiceTest {

    @Mock
    private DiagramShareRepository shareRepository;

    @Spy
    private DiagramShareMapper shareMapper = new DiagramShareMapper("http://localhost:5173");

    @Mock
    private DiagramService diagramService;

    @Mock
    private DiagramCommentService commentService;

    @Mock
    private AuthenticatedUser authenticatedUser;

    private DiagramShareService shareService;

    @BeforeEach
    void setUp() {
        shareService = new DiagramShareService(
                shareRepository, shareMapper, diagramService, commentService, authenticatedUser, 7L);
    }

    @Test
    void createGeneratesSecureTokenAndPublicUrl() {
        Diagram diagram = diagram();
        User creator = user();
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(authenticatedUser.currentUser()).thenReturn(creator);
        when(shareRepository.existsByToken(any())).thenReturn(false);
        when(shareRepository.save(any(DiagramShare.class))).thenAnswer(invocation -> {
            DiagramShare saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", UUID.randomUUID());
            return saved;
        });

        ShareResponse response = shareService.create(diagram.getId(),
                new ShareCreateRequest(ShareRole.COMMENTER, null));

        assertTrue(response.token().length() >= 32);
        assertTrue(response.token().matches("[A-Za-z0-9_-]+"));
        assertEquals("http://localhost:5173/editor/" + diagram.getId() + "#share=" + response.token(),
                response.url());
        assertFalse(response.url().contains("/api/v1/shared/"));
        assertEquals(ShareRole.COMMENTER, response.role());
        verify(diagramService).findOwnedDiagram(diagram.getId());
    }

    @Test
    void createRetriesWhenGeneratedTokenAlreadyExists() {
        Diagram diagram = diagram();
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(authenticatedUser.currentUser()).thenReturn(user());
        when(shareRepository.existsByToken(any())).thenReturn(true, false);
        when(shareRepository.save(any(DiagramShare.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ShareResponse response = shareService.create(diagram.getId(),
                new ShareCreateRequest(ShareRole.VIEWER, null));

        assertTrue(response.token().length() >= 32);
    }

    @Test
    void createAppliesSevenDayDefaultExpiration() {
        Diagram diagram = diagram();
        stubCreate(diagram);
        Instant before = Instant.now();

        ShareResponse response = shareService.create(diagram.getId(),
                new ShareCreateRequest(ShareRole.VIEWER, null));

        Instant after = Instant.now();
        assertNotNull(response.expiresAt());
        assertFalse(response.expiresAt().isBefore(before.plus(Duration.ofDays(7)).minusSeconds(1)));
        assertFalse(response.expiresAt().isAfter(after.plus(Duration.ofDays(7)).plusSeconds(1)));
    }

    @Test
    void createPreservesRequestedExpiration() {
        Diagram diagram = diagram();
        stubCreate(diagram);
        Instant requested = Instant.now().plus(Duration.ofDays(30));

        ShareResponse response = shareService.create(diagram.getId(),
                new ShareCreateRequest(ShareRole.VIEWER, requested));

        assertEquals(requested, response.expiresAt());
    }

    @Test
    void listAndDeleteVerifyDiagramOwnership() {
        Diagram diagram = diagram();
        DiagramShare share = share(diagram, ShareRole.VIEWER, null);
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(shareRepository.findByDiagramIdOrderByCreatedAtDesc(diagram.getId())).thenReturn(List.of(share));
        when(shareRepository.findByIdAndDiagramId(share.getId(), diagram.getId())).thenReturn(Optional.of(share));

        assertEquals(1, shareService.list(diagram.getId()).size());
        shareService.delete(diagram.getId(), share.getId());

        verify(shareRepository).delete(share);
    }

    @Test
    void deleteRejectsShareFromAnotherDiagram() {
        Diagram diagram = diagram();
        UUID shareId = UUID.randomUUID();
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(shareRepository.findByIdAndDiagramId(shareId, diagram.getId())).thenReturn(Optional.empty());

        assertThrows(ShareNotFoundException.class, () -> shareService.delete(diagram.getId(), shareId));
    }

    @Test
    void unknownTokenReturnsNotFound() {
        when(shareRepository.findByToken("missing")).thenReturn(Optional.empty());

        assertThrows(ShareNotFoundException.class, () -> shareService.getSharedDiagram("missing"));
    }

    @Test
    void expiredTokenReturnsForbidden() {
        Diagram diagram = diagram();
        DiagramShare share = share(diagram, ShareRole.EDITOR, Instant.now().minus(1, ChronoUnit.DAYS));
        when(shareRepository.findByToken(share.getToken())).thenReturn(Optional.of(share));

        assertThrows(ExpiredShareException.class, () -> shareService.getSharedDiagram(share.getToken()));
        verify(diagramService, never()).getBySharedLink(any());
    }

    @Test
    void getSharedRoleReturnsRoleAndValidatesExpiration() {
        Diagram diagram = diagram();
        DiagramShare active = share(diagram, ShareRole.COMMENTER, null);
        DiagramShare expired = share(diagram, ShareRole.EDITOR, Instant.now().minus(1, ChronoUnit.DAYS));
        when(shareRepository.findByToken(active.getToken())).thenReturn(Optional.of(active));
        when(shareRepository.findByToken(expired.getToken())).thenReturn(Optional.of(expired));

        assertEquals(ShareRole.COMMENTER, shareService.getSharedRole(active.getToken()));
        assertThrows(ExpiredShareException.class, () -> shareService.getSharedRole(expired.getToken()));
    }

    @Test
    void getSharedRoleRejectsUnknownToken() {
        when(shareRepository.findByToken("missing")).thenReturn(Optional.empty());

        assertThrows(ShareNotFoundException.class, () -> shareService.getSharedRole("missing"));
    }

    @Test
    void viewerCannotCommentOrEdit() {
        Diagram diagram = diagram();
        DiagramShare share = share(diagram, ShareRole.VIEWER, null);
        when(shareRepository.findByToken(share.getToken())).thenReturn(Optional.of(share));

        assertThrows(ForbiddenException.class, () -> shareService.createSharedComment(
                share.getToken(), new DiagramCommentRequest("Comentario")));
        assertThrows(ForbiddenException.class, () -> shareService.updateSharedDiagram(
                share.getToken(), updateRequest()));
        verify(commentService, never()).createForSharedDiagram(any(), any(), any());
        verify(diagramService, never()).updateShared(any(), any(), any());
    }

    @Test
    void commenterCanCommentButCannotEdit() {
        Diagram diagram = diagram();
        DiagramShare share = share(diagram, ShareRole.COMMENTER, null);
        DiagramCommentResponse expected = new DiagramCommentResponse(UUID.randomUUID(), diagram.getId(),
                UUID.randomUUID(), "Ana", "ana@example.com", "Comentario", false, null);
        when(shareRepository.findByToken(share.getToken())).thenReturn(Optional.of(share));
        when(commentService.createForSharedDiagram(eq(diagram.getId()), any(), eq("Comentario")))
                .thenReturn(expected);

        DiagramCommentResponse result = shareService.createSharedComment(
                share.getToken(), new DiagramCommentRequest("Comentario"));

        assertEquals(expected, result);
        assertThrows(ForbiddenException.class, () -> shareService.updateSharedDiagram(
                share.getToken(), updateRequest()));
    }

    @Test
    void editorCanUpdateUsingShareCreatorAsSnapshotActor() {
        Diagram diagram = diagram();
        DiagramShare share = share(diagram, ShareRole.EDITOR, null);
        DiagramResponse expected = new DiagramResponse(diagram.getId(), "Diagrama", DiagramType.GENERIC,
                UUID.randomUUID(), "Proyecto", "{}", 1, null, null, 1L);
        when(shareRepository.findByToken(share.getToken())).thenReturn(Optional.of(share));
        when(diagramService.updateShared(eq(diagram.getId()), any(DiagramUpdateRequest.class),
                eq(share.getCreatedBy().getId()))).thenReturn(expected);

        DiagramResponse result = shareService.updateSharedDiagram(share.getToken(), updateRequest());

        assertEquals(expected, result);
    }

    @Test
    void sharedDiagramAndCommentsUseTokenWithoutSession() {
        Diagram diagram = diagram();
        DiagramShare share = share(diagram, ShareRole.VIEWER, null);
        DiagramResponse expected = new DiagramResponse(diagram.getId(), "Diagrama", DiagramType.GENERIC,
                UUID.randomUUID(), "Proyecto", "{}", 1, null, null, 1L);
        when(shareRepository.findByToken(share.getToken())).thenReturn(Optional.of(share));
        when(diagramService.getBySharedLink(diagram.getId())).thenReturn(expected);
        when(commentService.listForSharedDiagram(diagram.getId())).thenReturn(List.of());

        assertEquals(expected, shareService.getSharedDiagram(share.getToken()));
        assertTrue(shareService.listSharedComments(share.getToken()).isEmpty());
        verify(diagramService, never()).findOwnedDiagram(any());
        assertFalse(share.getExpiresAt() != null);
    }

    private void stubCreate(Diagram diagram) {
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(authenticatedUser.currentUser()).thenReturn(user());
        when(shareRepository.existsByToken(any())).thenReturn(false);
        when(shareRepository.save(any(DiagramShare.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private User user() {
        User user = new User("Ana", "ana@example.com", "hash");
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        return user;
    }

    private Diagram diagram() {
        Diagram diagram = new Diagram("Diagrama", DiagramType.GENERIC, null, "{}", 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        return diagram;
    }

    private DiagramShare share(Diagram diagram, ShareRole role, Instant expiresAt) {
        DiagramShare share = new DiagramShare(diagram, "token-" + UUID.randomUUID(), role, user(), expiresAt);
        ReflectionTestUtils.setField(share, "id", UUID.randomUUID());
        return share;
    }

    private DiagramUpdateRequest updateRequest() {
        return new DiagramUpdateRequest("Diagrama", DiagramType.GENERIC, "{}", 1, 0L);
    }
}
