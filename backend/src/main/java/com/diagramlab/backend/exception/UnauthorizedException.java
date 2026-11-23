package com.diagramlab.backend.exception;

public class UnauthorizedException extends RuntimeException {

    public UnauthorizedException() {
        super("Se requiere autenticación");
    }
}
