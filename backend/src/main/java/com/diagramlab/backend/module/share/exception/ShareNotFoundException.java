package com.diagramlab.backend.module.share.exception;

import java.util.UUID;

import com.diagramlab.backend.exception.DiagramNotFoundException;

public class ShareNotFoundException extends DiagramNotFoundException {

    public ShareNotFoundException() {
        super(UUID.randomUUID());
    }

    @Override
    public String getMessage() {
        return "No se encontró el enlace compartido.";
    }
}
