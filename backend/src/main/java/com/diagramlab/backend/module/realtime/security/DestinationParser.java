package com.diagramlab.backend.module.realtime.security;

import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class DestinationParser {

    private static final String UUID_REGEX =
            "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
    private static final Pattern DIAGRAM_DESTINATION =
            Pattern.compile("^/(?:topic|app)/diagram/([^/]+)(?:/.*)?$");
    private static final Pattern UUID_PATTERN = Pattern.compile("^" + UUID_REGEX + "$");

    private DestinationParser() {
    }

    public static boolean isDiagramDestination(String destination) {
        return destination != null
                && (destination.startsWith("/topic/diagram/") || destination.startsWith("/app/diagram/"));
    }

    public static Optional<UUID> extractDiagramId(String destination) {
        if (destination == null) {
            return Optional.empty();
        }
        Matcher matcher = DIAGRAM_DESTINATION.matcher(destination);
        return matcher.matches() ? parseDiagramId(matcher.group(1)) : Optional.empty();
    }

    public static Optional<UUID> parseDiagramId(String candidate) {
        if (candidate == null || !UUID_PATTERN.matcher(candidate).matches()) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(candidate));
        } catch (IllegalArgumentException exception) {
            return Optional.empty();
        }
    }
}
