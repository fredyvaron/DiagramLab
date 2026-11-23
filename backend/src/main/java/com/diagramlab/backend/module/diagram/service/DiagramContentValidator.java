package com.diagramlab.backend.module.diagram.service;

import java.util.HashSet;
import java.util.Set;

import com.diagramlab.backend.exception.InvalidDiagramContentException;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class DiagramContentValidator {

    private final ObjectMapper objectMapper;

    public DiagramContentValidator(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void validate(String content) {
        JsonNode root;
        try {
            root = objectMapper.readTree(content);
        } catch (JacksonException exception) {
            throw new InvalidDiagramContentException("el JSON no es válido");
        }

        if (root == null || !root.isObject()) {
            throw new InvalidDiagramContentException("se espera un objeto JSON");
        }

        JsonNode arraysRoot = root;
        JsonNode snapshot = root.get("snapshot");
        if (snapshot != null && snapshot.isObject()
                && snapshot.has("nodes") && snapshot.has("edges")) {
            arraysRoot = snapshot;
        }
        requireArray(arraysRoot, "nodes");
        requireArray(arraysRoot, "edges");

        Set<String> ids = new HashSet<>();
        collectIds(arraysRoot.get("nodes"), "nodo", ids);
        collectIds(arraysRoot.get("edges"), "conexión", ids);
    }

    private void requireArray(JsonNode root, String field) {
        JsonNode value = root.get(field);
        if (value == null || !value.isArray()) {
            throw new InvalidDiagramContentException("falta el arreglo '" + field + "'");
        }
    }

    private void collectIds(JsonNode array, String label, Set<String> ids) {
        for (JsonNode element : array) {
            if (!element.isObject()
                    || !element.hasNonNull("id")
                    || !element.get("id").isTextual()
                    || element.get("id").asText().isBlank()) {
                throw new InvalidDiagramContentException("un " + label + " no tiene un id válido");
            }
            String id = element.get("id").asText();
            if (!ids.add(id)) {
                throw new InvalidDiagramContentException("id duplicado '" + id + "'");
            }
        }
    }
}
