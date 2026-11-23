package com.diagramlab.backend.module.realtime.service;

import com.diagramlab.backend.module.realtime.dto.CursorMessage;
import com.diagramlab.backend.module.realtime.dto.DiagramUpdateMessage;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import static com.diagramlab.backend.module.realtime.service.RealtimePayloadValidator.MAX_UPDATE_CONTENT_BYTES;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RealtimePayloadValidatorTest {

    private final RealtimePayloadValidator validator = new RealtimePayloadValidator(new ObjectMapper());

    @Test
    void acceptsNonEmptyJsonObjectUpdate() {
        assertTrue(validator.isValidUpdate(new DiagramUpdateMessage("{\"nodes\": [], \"edges\": []}", 3L)));
    }

    @Test
    void rejectsNullOrEmptyUpdateContent() {
        assertFalse(validator.isValidUpdate(new DiagramUpdateMessage(null, 1L)));
        assertFalse(validator.isValidUpdate(new DiagramUpdateMessage("", 1L)));
        assertFalse(validator.isValidUpdate(new DiagramUpdateMessage("   ", 1L)));
    }

    @Test
    void rejectsInvalidJsonShapes() {
        assertFalse(validator.isValidContent("[]"));
        assertFalse(validator.isValidContent("{}"));
        assertFalse(validator.isValidContent("{nodes: ["));
        assertFalse(validator.isValidContent("null"));
    }

    @Test
    void rejectsUpdateContentOverTwoMegabytes() {
        String oversized = "{\"data\":\"" + "a".repeat(MAX_UPDATE_CONTENT_BYTES) + "\"}";

        assertFalse(validator.isValidContent(oversized));
        assertFalse(validator.isValidUpdate(new DiagramUpdateMessage(oversized, 1L)));
    }

    @Test
    void rejectsMissingOrNegativeVersion() {
        assertFalse(validator.isValidUpdate(new DiagramUpdateMessage("{\"nodes\": []}", null)));
        assertFalse(validator.isValidUpdate(new DiagramUpdateMessage("{\"nodes\": []}", -1L)));
    }

    @Test
    void validatesCursorCoordinates() {
        assertTrue(validator.isValidCursor(new CursorMessage(120.5, -80.25)));
        assertFalse(validator.isValidCursor(new CursorMessage(null, 0d)));
        assertFalse(validator.isValidCursor(new CursorMessage(0d, Double.NaN)));
        assertFalse(validator.isValidCursor(new CursorMessage(1_000_001d, 0d)));
    }
}
