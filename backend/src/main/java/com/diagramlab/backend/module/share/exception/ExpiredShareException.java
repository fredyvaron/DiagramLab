package com.diagramlab.backend.module.share.exception;

import com.diagramlab.backend.exception.ForbiddenException;

public class ExpiredShareException extends ForbiddenException {

    public ExpiredShareException() {
        super("El enlace compartido ha expirado.");
    }
}
