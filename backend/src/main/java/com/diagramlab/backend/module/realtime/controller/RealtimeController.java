package com.diagramlab.backend.module.realtime.controller;

import java.time.Instant;
import java.util.UUID;

import com.diagramlab.backend.module.realtime.dto.CursorEvent;
import com.diagramlab.backend.module.realtime.dto.CursorMessage;
import com.diagramlab.backend.module.realtime.dto.DiagramUpdateEvent;
import com.diagramlab.backend.module.realtime.dto.DiagramUpdateMessage;
import com.diagramlab.backend.module.realtime.dto.PresenceEvent;
import com.diagramlab.backend.module.realtime.security.DestinationAuthorizationInterceptor;
import com.diagramlab.backend.module.realtime.security.DestinationParser;
import com.diagramlab.backend.module.realtime.service.RealtimePayloadValidator;
import com.diagramlab.backend.module.realtime.service.StableColorResolver;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Controller;

@Controller
public class RealtimeController {

    private static final Logger log = LoggerFactory.getLogger(RealtimeController.class);
    private static final String GUEST_EMAIL = "invitado";

    private final SimpMessagingTemplate messagingTemplate;
    private final StableColorResolver colorResolver;
    private final RealtimePayloadValidator payloadValidator;

    public RealtimeController(SimpMessagingTemplate messagingTemplate,
                              StableColorResolver colorResolver,
                              RealtimePayloadValidator payloadValidator) {
        this.messagingTemplate = messagingTemplate;
        this.colorResolver = colorResolver;
        this.payloadValidator = payloadValidator;
    }

    @MessageMapping("/diagram/{diagramId}/presence.join")
    public void presenceJoin(@DestinationVariable String diagramId, Message<?> message) {
        broadcastPresence(diagramId, "join", participantEmail(message));
    }

    @MessageMapping("/diagram/{diagramId}/presence.leave")
    public void presenceLeave(@DestinationVariable String diagramId, Message<?> message) {
        broadcastPresence(diagramId, "leave", participantEmail(message));
    }

    @MessageMapping("/diagram/{diagramId}/cursor")
    public void cursor(@DestinationVariable String diagramId, CursorMessage payload, Message<?> message) {
        if (!payloadValidator.isValidCursor(payload)) {
            log.warn("Se descartó un cursor con coordenadas inválidas para el diagrama {}.", diagramId);
            return;
        }
        messagingTemplate.convertAndSend(
                "/topic/diagram/" + normalizeDiagramId(diagramId) + "/cursor",
                new CursorEvent(participantEmail(message), payload.x(), payload.y(), Instant.now()));
    }

    @MessageMapping("/diagram/{diagramId}/update")
    public void update(@DestinationVariable String diagramId, DiagramUpdateMessage payload, Message<?> message) {
        if (!payloadValidator.isValidUpdate(payload)) {
            log.warn("Se descartó una actualización inválida o mayor a 2 MB para el diagrama {}.", diagramId);
            return;
        }
        messagingTemplate.convertAndSend(
                "/topic/diagram/" + normalizeDiagramId(diagramId) + "/update",
                new DiagramUpdateEvent(
                        participantEmail(message), payload.content(), payload.version(), Instant.now()));
    }

    private void broadcastPresence(String diagramId, String type, String email) {
        messagingTemplate.convertAndSend(
                "/topic/diagram/" + normalizeDiagramId(diagramId) + "/presence",
                new PresenceEvent(type, email, colorResolver.colorFor(email), Instant.now()));
    }

    private String normalizeDiagramId(String diagramId) {
        return DestinationParser.parseDiagramId(diagramId)
                .map(UUID::toString)
                .orElseThrow(() -> new AccessDeniedException("El identificador del diagrama no es un UUID válido."));
    }

    private String participantEmail(Message<?> message) {
        SimpMessageHeaderAccessor accessor = SimpMessageHeaderAccessor.wrap(message);
        if (accessor.getUser() != null && accessor.getUser().getName() != null
                && !accessor.getUser().getName().isBlank()) {
            return accessor.getUser().getName();
        }
        if (accessor.getFirstNativeHeader(DestinationAuthorizationInterceptor.SHARE_TOKEN_HEADER) != null) {
            return GUEST_EMAIL;
        }
        throw new AccessDeniedException("No se pudo identificar al participante de la colaboración.");
    }
}
