package com.diagramlab.backend.module.diagram.service;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;

public interface DiagramVersionRecorder {

    void record(Diagram diagram, UUID actorId);
}
