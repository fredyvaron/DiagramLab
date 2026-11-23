package com.diagramlab.backend.exception;

import java.util.UUID;

public class DiagramNotFoundException extends RuntimeException {

    public DiagramNotFoundException(UUID id) {
        super("No se encontró el diagrama " + id);
    }
}
