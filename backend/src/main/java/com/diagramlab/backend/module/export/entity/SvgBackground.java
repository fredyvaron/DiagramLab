package com.diagramlab.backend.module.export.entity;

import com.diagramlab.backend.module.export.exception.InvalidDiagramBackgroundException;

public enum SvgBackground {
    TRANSPARENT,
    WHITE;

    public static SvgBackground from(String value) {
        if (value == null || value.equalsIgnoreCase("transparent")) {
            return TRANSPARENT;
        }
        if (value.equalsIgnoreCase("white")) {
            return WHITE;
        }
        throw new InvalidDiagramBackgroundException();
    }
}
