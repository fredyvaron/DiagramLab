package com.diagramlab.backend.module.export.exception;

import com.diagramlab.backend.exception.InvalidDiagramContentException;

public class InvalidDiagramBackgroundException extends InvalidDiagramContentException {

    public InvalidDiagramBackgroundException() {
        super("el fondo debe ser 'transparent' o 'white'");
    }
}
