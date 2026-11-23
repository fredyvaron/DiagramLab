package com.diagramlab.backend.module.realtime.security;

import java.security.Principal;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.realtime.service.DiagramAccessService;
import com.diagramlab.backend.module.realtime.service.ShareTokenValidator;
import com.diagramlab.backend.module.share.entity.ShareRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DestinationAuthorizationInterceptorTest {

    private static final UUID DIAGRAM_ID = UUID.fromString("7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40");
    private static final String OWNER = "owner@example.com";
    private static final String OTHER_USER = "other@example.com";
    private static final String TOKEN = "valid-token";

    @Mock
    private DiagramAccessService diagramAccessService;
    @Mock
    private ShareTokenValidator shareTokenValidator;
    @Mock
    private MessageChannel channel;

    private DestinationAuthorizationInterceptor interceptor;

    @BeforeEach
    void setUp() {
        interceptor = new DestinationAuthorizationInterceptor(diagramAccessService, shareTokenValidator);
    }

    @Test
    void connectWithAuthenticatedSessionIsAllowed() {
        Message<?> message = message(SimpMessageType.CONNECT, null, principal(OWNER), null);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
        verifyNoInteractions(diagramAccessService, shareTokenValidator);
    }

    @Test
    void connectWithShareTokenIsAllowed() {
        Message<?> message = message(SimpMessageType.CONNECT, null, null, TOKEN);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
        verifyNoInteractions(diagramAccessService, shareTokenValidator);
    }

    @Test
    void connectWithoutIdentityIsRejected() {
        Message<?> message = message(SimpMessageType.CONNECT, null, null, null);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
    }

    @Test
    void subscribeByOwnerIsAllowed() {
        when(diagramAccessService.isOwnedBy(DIAGRAM_ID, OWNER)).thenReturn(true);
        Message<?> message = message(SimpMessageType.SUBSCRIBE,
                "/topic/diagram/" + DIAGRAM_ID + "/presence", principal(OWNER), null);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
    }

    @Test
    void subscribeByNonOwnerIsRejected() {
        when(diagramAccessService.isOwnedBy(DIAGRAM_ID, OTHER_USER)).thenReturn(false);
        Message<?> message = message(SimpMessageType.SUBSCRIBE,
                "/topic/diagram/" + DIAGRAM_ID + "/cursor", principal(OTHER_USER), null);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
    }

    @Test
    void viewerWithShareTokenCanSubscribeToDiagramTopics() {
        when(shareTokenValidator.findRole(DIAGRAM_ID, TOKEN)).thenReturn(Optional.of(ShareRole.VIEWER));
        Message<?> message = message(SimpMessageType.SUBSCRIBE,
                "/topic/diagram/" + DIAGRAM_ID + "/update", null, TOKEN);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
    }

    @Test
    void editorWithShareTokenCanSendUpdate() {
        when(shareTokenValidator.findRole(DIAGRAM_ID, TOKEN)).thenReturn(Optional.of(ShareRole.EDITOR));
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/update", null, TOKEN);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
    }

    @Test
    void viewerWithShareTokenCannotSendUpdate() {
        when(shareTokenValidator.findRole(DIAGRAM_ID, TOKEN)).thenReturn(Optional.of(ShareRole.VIEWER));
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/update", null, TOKEN);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
    }

    @Test
    void commenterWithShareTokenCanSendCursor() {
        when(shareTokenValidator.findRole(DIAGRAM_ID, TOKEN)).thenReturn(Optional.of(ShareRole.COMMENTER));
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/cursor", null, TOKEN);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
    }

    @Test
    void commenterWithShareTokenCannotSendUpdate() {
        when(shareTokenValidator.findRole(DIAGRAM_ID, TOKEN)).thenReturn(Optional.of(ShareRole.COMMENTER));
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/update", null, TOKEN);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
    }

    @Test
    void viewerWithShareTokenCannotSendPresenceJoin() {
        when(shareTokenValidator.findRole(DIAGRAM_ID, TOKEN)).thenReturn(Optional.of(ShareRole.VIEWER));
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/presence.join", null, TOKEN);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
    }

    @Test
    void authenticatedNonOwnerWithEditorTokenCanSendUpdate() {
        when(diagramAccessService.isOwnedBy(DIAGRAM_ID, OTHER_USER)).thenReturn(false);
        when(shareTokenValidator.findRole(DIAGRAM_ID, TOKEN)).thenReturn(Optional.of(ShareRole.EDITOR));
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/update", principal(OTHER_USER), TOKEN);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
    }

    @Test
    void sendWithExpiredShareTokenIsRejected() {
        when(shareTokenValidator.findRole(DIAGRAM_ID, "expired-token")).thenReturn(Optional.empty());
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/cursor", null, "expired-token");

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
    }

    @Test
    void unknownApplicationActionIsRejectedBeforeAnyLookup() {
        Message<?> message = message(SimpMessageType.MESSAGE,
                "/app/diagram/" + DIAGRAM_ID + "/delete", principal(OWNER), TOKEN);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
        verifyNoInteractions(diagramAccessService, shareTokenValidator);
    }

    @Test
    void malformedDiagramIdIsRejectedBeforeAnyLookup() {
        Message<?> message = message(SimpMessageType.SUBSCRIBE,
                "/topic/diagram/not-a-uuid/presence", principal(OWNER), null);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(message, channel));
        verifyNoInteractions(diagramAccessService, shareTokenValidator);
    }

    @Test
    void unrelatedDestinationIsIgnored() {
        Message<?> message = message(SimpMessageType.SUBSCRIBE, "/user/queue/errors", null, null);

        assertDoesNotThrow(() -> interceptor.preSend(message, channel));
        verifyNoInteractions(diagramAccessService, shareTokenValidator);
    }

    private Message<byte[]> message(SimpMessageType type, String destination,
                                    Principal principal, String shareToken) {
        SimpMessageHeaderAccessor accessor = SimpMessageHeaderAccessor.create(type);
        if (destination != null) {
            accessor.setDestination(destination);
        }
        if (principal != null) {
            accessor.setUser(principal);
        }
        if (shareToken != null) {
            accessor.setNativeHeader(DestinationAuthorizationInterceptor.SHARE_TOKEN_HEADER, shareToken);
        }
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private Principal principal(String name) {
        return () -> name;
    }
}
