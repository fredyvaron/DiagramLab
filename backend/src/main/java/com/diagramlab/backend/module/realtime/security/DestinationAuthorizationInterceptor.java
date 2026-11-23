package com.diagramlab.backend.module.realtime.security;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.diagramlab.backend.module.realtime.service.DiagramAccessService;
import com.diagramlab.backend.module.realtime.service.ShareTokenValidator;
import com.diagramlab.backend.module.share.entity.ShareRole;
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

    private static final String TOPIC_PREFIX = "/topic/diagram/";
    private static final String APPLICATION_PREFIX = "/app/diagram/";
    private static final Set<ShareRole> ANY_SHARE_ROLE = Set.of(ShareRole.values());
    private static final Set<ShareRole> PARTICIPATION_ROLES = Set.of(ShareRole.COMMENTER, ShareRole.EDITOR);
    private static final Set<ShareRole> EDITOR_ROLE = Set.of(ShareRole.EDITOR);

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
            authorizeDestination(accessor, messageType);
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

    private void authorizeDestination(SimpMessageHeaderAccessor accessor, SimpMessageType messageType) {
        String destination = accessor.getDestination();
        if (!DestinationParser.isDiagramDestination(destination)) {
            return;
        }
        UUID diagramId = DestinationParser.extractDiagramId(destination).orElseThrow(() ->
                new AccessDeniedException("El destino no contiene un UUID de diagrama válido: " + destination));

        Set<ShareRole> requiredRoles = allowedRoles(destination, messageType);
        String email = authenticatedUser(accessor);
        if (email != null && diagramAccessService.isOwnedBy(diagramId, email)) {
            return;
        }

        String token = shareToken(accessor);
        if (!StringUtils.hasText(token)) {
            throw new AccessDeniedException(email != null
                    ? "El diagrama no pertenece al usuario autenticado y no se aportó un enlace compartido válido."
                    : "Se requiere un enlace compartido válido para este destino.");
        }
        ShareRole role = shareTokenValidator.findRole(diagramId, token)
                .orElseThrow(() -> new AccessDeniedException(
                        "El enlace compartido no es válido o ha caducado."));
        if (!requiredRoles.contains(role)) {
            throw new AccessDeniedException("El rol del enlace compartido no permite esta acción.");
        }
    }

    private Set<ShareRole> allowedRoles(String destination, SimpMessageType messageType) {
        if (destination.startsWith(TOPIC_PREFIX)) {
            return ANY_SHARE_ROLE;
        }
        if (SimpMessageType.SUBSCRIBE == messageType) {
            throw new AccessDeniedException("No se permite suscribirse a destinos de aplicación.");
        }
        return switch (actionOf(destination)) {
            case "update" -> EDITOR_ROLE;
            case "cursor", "presence.join", "presence.leave" -> PARTICIPATION_ROLES;
            default -> throw new AccessDeniedException(
                    "La acción solicitada en el diagrama no está permitida: " + destination);
        };
    }

    private String actionOf(String destination) {
        if (destination == null || !destination.startsWith(APPLICATION_PREFIX)) {
            return "";
        }
        String remainder = destination.substring(APPLICATION_PREFIX.length());
        int separator = remainder.indexOf('/');
        return separator < 0 ? "" : remainder.substring(separator + 1);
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
