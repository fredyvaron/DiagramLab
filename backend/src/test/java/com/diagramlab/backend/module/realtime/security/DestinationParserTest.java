package com.diagramlab.backend.module.realtime.security;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DestinationParserTest {

    private static final UUID DIAGRAM_ID = UUID.fromString("7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40");

    @Test
    void extractsUuidFromTopicDestination() {
        assertEquals(Optional.of(DIAGRAM_ID),
                DestinationParser.extractDiagramId("/topic/diagram/" + DIAGRAM_ID + "/presence"));
    }

    @Test
    void extractsUuidFromApplicationDestination() {
        assertEquals(Optional.of(DIAGRAM_ID),
                DestinationParser.extractDiagramId("/app/diagram/" + DIAGRAM_ID + "/update"));
    }

    @Test
    void acceptsDestinationWithoutSuffix() {
        assertEquals(Optional.of(DIAGRAM_ID),
                DestinationParser.extractDiagramId("/topic/diagram/" + DIAGRAM_ID));
    }

    @Test
    void rejectsMalformedOrForeignDestinations() {
        assertFalse(DestinationParser.extractDiagramId("/topic/diagram/not-a-uuid/presence").isPresent());
        assertFalse(DestinationParser.extractDiagramId("/topic/other/" + DIAGRAM_ID).isPresent());
        assertFalse(DestinationParser.extractDiagramId("/queue/diagram/" + DIAGRAM_ID).isPresent());
        assertFalse(DestinationParser.extractDiagramId(null).isPresent());
    }

    @Test
    void detectsDiagramDestinationsBeforeParsing() {
        assertTrue(DestinationParser.isDiagramDestination("/topic/diagram/" + DIAGRAM_ID + "/cursor"));
        assertTrue(DestinationParser.isDiagramDestination("/app/diagram/" + DIAGRAM_ID + "/cursor"));
        assertTrue(DestinationParser.isDiagramDestination("/topic/diagram/invalid"));
        assertFalse(DestinationParser.isDiagramDestination("/topic/other/" + DIAGRAM_ID));
        assertFalse(DestinationParser.isDiagramDestination("/user/queue/errors"));
    }
}
