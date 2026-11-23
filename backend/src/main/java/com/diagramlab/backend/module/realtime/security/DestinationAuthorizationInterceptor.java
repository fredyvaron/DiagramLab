package com.diagramlab.backend.module.realtime.security;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.diagramlab.backend.module.realtime.service.DiagramAccessService;
import com.diagramlab.backend.module.realtime.service.ShareTokenValidator;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

@Component
public class DestinationAuthorizationInterceptor implements ChannelInterceptor {

    public static final String SHARE_TOKEN_HEADER = "X-Share-Token";

    private final DiagramAccessService diagramAccessService;
    private final ShareTokenValidator shareTokenValidator;

    public DestinationAuthorizationInterceptor(DiagramAccessService diagramAccessService,
                                               ShareTokenValidator shareTokenValidator) {
        this.diagramAccessService = diagramAccessService;
        this.shareTokenValidator = shareTokenValidator;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        SimpMessageHeaderAccessor accessor = SimpMessageHeaderAccessor.wrap(message);
        SimpMessageType messageType = accessor.getMessageType();
        if (SimpMessageType.CONNECT == messageType) {
            authorizeConnect(accessor);
        } else if (SimpMessageType.SUBSCRIBE == messageType || SimpMessageType.MESSAGE == messageType) {
            authorizeDestination(accessor);
        }
        return message;
    }

    private void authorizeConnect(SimpMessageHeaderAccessor accessor) {
        if (authenticatedUser(accessor) != null) {
            return;
        }
        if (!StringUtils.hasText(shareToken(accessor))) {
            throw new AccessDeniedException(
                    "La conexión requiere una sesión autenticada o el encabezado X-Share-Token.");
        }
    }

    private void authorizeDestination(SimpMessageHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (!DestinationParser.isDiagramDestination(destination)) {
            return;
        }
        UUID diagramId = DestinationParser.extractDiagramId(destination).orElseThrow(() ->
                new AccessDeniedException("El destino no contiene un UUID de diagrama válido: " + destination));

        String email = authenticatedUser(accessor);
        if (email != null) {
            if (!diagramAccessService.isOwnedBy(diagramId, email)) {
                throw new AccessDeniedException("El diagrama no pertenece al usuario autenticado.");
            }
            return;
        }

        String token = shareToken(accessor);
        if (!StringUtils.hasText(token) || !shareTokenValidator.isValid(diagramId, token)) {
            throw new AccessDeniedException("El enlace compartido no es válido o ha caducado.");
        }
    }

    private String authenticatedUser(SimpMessageHeaderAccessor accessor) {
        Principal principal = accessor.getUser();
        if (principal != null && StringUtils.hasText(principal.getName())) {
            return principal.getName();
        }
        Object header = accessor.getHeader(SimpMessageHeaderAccessor.USER_HEADER);
        if (header instanceof Principal headerPrincipal && StringUtils.hasText(headerPrincipal.getName())) {
            return headerPrincipal.getName();
        }
        if (header instanceof String headerEmail && StringUtils.hasText(headerEmail)) {
            return headerEmail;
        }
        return null;
    }

    private String shareToken(SimpMessageHeaderAccessor accessor) {
        Map<String, List<String>> nativeHeaders = accessor.toNativeHeaderMap();
        if (nativeHeaders != null) {
            for (Map.Entry<String, List<String>> entry : nativeHeaders.entrySet()) {
                if (SHARE_TOKEN_HEADER.equalsIgnoreCase(entry.getKey()) && entry.getValue() != null) {
                    for (String value : entry.getValue()) {
                        if (StringUtils.hasText(value)) {
                            return value.trim();
                        }
                    }
                }
            }
        }
        Object header = accessor.getHeader(SHARE_TOKEN_HEADER);
        return header instanceof String value && StringUtils.hasText(value) ? value.trim() : null;
    }
}
