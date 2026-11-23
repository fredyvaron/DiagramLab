package com.diagramlab.backend.module.diagram.service;

import com.diagramlab.backend.exception.InvalidDiagramContentException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DiagramContentValidatorTest {

    private DiagramContentValidator validator;

    @BeforeEach
    void setUp() {
        validator = new DiagramContentValidator(new ObjectMapper());
    }

    @Test
    void acceptsFrontendDocumentShape() {
        String content = """
                {
                  "version": 1,
                  "nodes": [
                    {"id": "n1", "type": "service", "position": {"x": 0, "y": 0}, "data": {}},
                    {"id": "n2", "type": "database", "position": {"x": 100, "y": 0}, "data": {}}
                  ],
                  "edges": [{"id": "e1", "source": "n1", "target": "n2"}],
                  "viewport": {"x": 0, "y": 0, "zoom": 1}
                }
                """;

        assertDoesNotThrow(() -> validator.validate(content));
    }

    @Test
    void acceptsSerializedEnvelopeWithSnapshot() {
        String content = """
                {
                  "version": 1,
                  "schemaVersion": 2,
                  "id": "7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40",
                  "engine": "DATABASE_ERD",
                  "name": "Dominio",
                  "createdAt": "2026-11-22T10:00:00.000Z",
                  "updatedAt": "2026-11-22T10:00:00.000Z",
                  "savedAt": "2026-11-22T10:00:00.000Z",
                  "snapshot": {
                    "nodes": [{"id": "node-1", "position": {"x": 0, "y": 0}, "data": {}}],
                    "edges": [],
                    "viewport": {"x": 0, "y": 0, "zoom": 1}
                  }
                }
                """;

        assertDoesNotThrow(() -> validator.validate(content));
    }

    @Test
    void rejectsEnvelopeWithInvalidSnapshotIds() {
        String content = """
                {"snapshot": {"nodes": [{"id": "dup"}], "edges": [{"id": "dup"}]}}
                """;

        InvalidDiagramContentException exception =
                assertThrows(InvalidDiagramContentException.class, () -> validator.validate(content));

        assertTrue(exception.getMessage().contains("id duplicado"));
    }

    @Test
    void rejectsMalformedJson() {
        InvalidDiagramContentException exception =
                assertThrows(InvalidDiagramContentException.class, () -> validator.validate("{nodes: ["));

        assertTrue(exception.getMessage().contains("el JSON no es válido"));
    }

    @Test
    void rejectsNonObjectRoot() {
        InvalidDiagramContentException exception =
                assertThrows(InvalidDiagramContentException.class, () -> validator.validate("[]"));

        assertTrue(exception.getMessage().contains("se espera un objeto JSON"));
    }

    @Test
    void rejectsMissingArrays() {
        InvalidDiagramContentException exception =
                assertThrows(InvalidDiagramContentException.class, () -> validator.validate("{\"nodes\": []}"));

        assertTrue(exception.getMessage().contains("falta el arreglo 'edges'"));
    }

    @Test
    void rejectsNodeWithoutValidId() {
        String content = """
                {"nodes": [{"type": "service"}], "edges": []}
                """;

        InvalidDiagramContentException exception =
                assertThrows(InvalidDiagramContentException.class, () -> validator.validate(content));

        assertTrue(exception.getMessage().contains("id válido"));
    }

    @Test
    void rejectsDuplicateIdBetweenNodesAndEdges() {
        String content = """
                {"nodes": [{"id": "dup"}], "edges": [{"id": "dup"}]}
                """;

        InvalidDiagramContentException exception =
                assertThrows(InvalidDiagramContentException.class, () -> validator.validate(content));

        assertTrue(exception.getMessage().contains("id duplicado"));
    }
}
