package com.diagramlab.backend.exception;

public class InvalidDiagramContentException extends RuntimeException {

    public InvalidDiagramContentException(String detail) {
        super("Contenido de diagrama inválido: " + detail);
    }
}
