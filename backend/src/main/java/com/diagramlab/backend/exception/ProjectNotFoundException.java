package com.diagramlab.backend.exception;

import java.util.UUID;

public class ProjectNotFoundException extends RuntimeException {

    public ProjectNotFoundException(UUID id) {
        super("No se encontró el proyecto " + id);
    }
}
