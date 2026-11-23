package com.diagramlab.backend.module.realtime.service;

import java.nio.charset.StandardCharsets;

import com.diagramlab.backend.module.realtime.dto.CursorMessage;
import com.diagramlab.backend.module.realtime.dto.DiagramUpdateMessage;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class RealtimePayloadValidator {

    public static final int MAX_UPDATE_CONTENT_BYTES = 2 * 1024 * 1024;
    static final double MAX_CURSOR_COORDINATE = 1_000_000d;

    private final ObjectMapper objectMapper;

    public RealtimePayloadValidator(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public boolean isValidUpdate(DiagramUpdateMessage payload) {
        return payload != null
                && payload.version() != null
                && payload.version() >= 0
                && isValidContent(payload.content());
    }

    public boolean isValidContent(String content) {
        if (content == null || content.isBlank()) {
            return false;
        }
        if (content.getBytes(StandardCharsets.UTF_8).length > MAX_UPDATE_CONTENT_BYTES) {
            return false;
        }
        try {
            JsonNode root = objectMapper.readTree(content);
            return root != null && root.isObject() && root.size() > 0;
        } catch (JacksonException exception) {
            return false;
        }
    }

    public boolean isValidCursor(CursorMessage payload) {
        return payload != null
                && payload.x() != null
                && payload.y() != null
                && Double.isFinite(payload.x())
                && Double.isFinite(payload.y())
                && Math.abs(payload.x()) <= MAX_CURSOR_COORDINATE
                && Math.abs(payload.y()) <= MAX_CURSOR_COORDINATE;
    }
}
