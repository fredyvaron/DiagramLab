package com.diagramlab.backend.module.realtime.controller;

import java.security.Principal;
import java.util.UUID;

import com.diagramlab.backend.module.realtime.dto.CursorEvent;
import com.diagramlab.backend.module.realtime.dto.CursorMessage;
import com.diagramlab.backend.module.realtime.dto.DiagramUpdateMessage;
import com.diagramlab.backend.module.realtime.dto.PresenceEvent;
import com.diagramlab.backend.module.realtime.security.DestinationAuthorizationInterceptor;
import com.diagramlab.backend.module.realtime.service.RealtimePayloadValidator;
import com.diagramlab.backend.module.realtime.service.StableColorResolver;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.support.MessageBuilder;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class RealtimeControllerTest {

    private static final UUID DIAGRAM_ID = UUID.fromString("7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40");

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    private RealtimeController controller;

    @BeforeEach
    void setUp() {
        controller = new RealtimeController(messagingTemplate, new StableColorResolver(),
                new RealtimePayloadValidator(new ObjectMapper()));
    }

    @Test
    void broadcastsPresenceWithStableColor() {
        Message<?> message = message(() -> "owner@example.com", false);

        controller.presenceJoin(DIAGRAM_ID.toString(), message);

        ArgumentCaptor<PresenceEvent> captor = ArgumentCaptor.forClass(PresenceEvent.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/diagram/" + DIAGRAM_ID + "/presence"), captor.capture());
        PresenceEvent event = captor.getValue();
        assertEquals("join", event.type());
        assertEquals("owner@example.com", event.email());
        assertEquals(new StableColorResolver().colorFor("owner@example.com"), event.color());
    }

    @Test
    void broadcastsValidCursor() {
        Message<?> message = message(() -> "owner@example.com", false);

        controller.cursor(DIAGRAM_ID.toString(), new CursorMessage(10d, -20d), message);

        ArgumentCaptor<CursorEvent> captor = ArgumentCaptor.forClass(CursorEvent.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/diagram/" + DIAGRAM_ID + "/cursor"), captor.capture());
        assertEquals("owner@example.com", captor.getValue().email());
        assertEquals(10d, captor.getValue().x());
    }

    @Test
    void guestWithoutSessionIsLabelledAsGuest() {
        Message<?> message = message(null, true);

        controller.presenceLeave(DIAGRAM_ID.toString(), message);

        ArgumentCaptor<PresenceEvent> captor = ArgumentCaptor.forClass(PresenceEvent.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/diagram/" + DIAGRAM_ID + "/presence"), captor.capture());
        assertEquals("invitado", captor.getValue().email());
        assertEquals("leave", captor.getValue().type());
    }

    @Test
    void discardsInvalidOrOversizedUpdates() {
        Message<?> message = message(() -> "owner@example.com", false);

        controller.update(DIAGRAM_ID.toString(), new DiagramUpdateMessage("{}", 1L), message);

        verifyNoInteractions(messagingTemplate);
    }

    private Message<byte[]> message(Principal principal, boolean withShareToken) {
        SimpMessageHeaderAccessor accessor = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        if (principal != null) {
            accessor.setUser(principal);
        }
        if (withShareToken) {
            accessor.setNativeHeader(DestinationAuthorizationInterceptor.SHARE_TOKEN_HEADER, "token");
        }
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}
