package com.diagramlab.backend.module.version.exception;

import java.util.UUID;

import com.diagramlab.backend.exception.DiagramNotFoundException;

public class DiagramVersionNotFoundException extends DiagramNotFoundException {

    private final UUID versionId;

    public DiagramVersionNotFoundException(UUID versionId) {
        super(versionId);
        this.versionId = versionId;
    }

    @Override
    public String getMessage() {
        return "No se encontró la versión " + versionId;
    }
}
