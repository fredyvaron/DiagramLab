package com.diagramlab.backend.module.diagram.mapper;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.user.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;

class DiagramMapperTest {

    @Test
    void toResponseExposesOptimisticLockingVersion() {
        User owner = new User("Ana", "ana@example.com", "hash");
        ReflectionTestUtils.setField(owner, "id", UUID.randomUUID());
        Project project = new Project("Proyecto A", "Descripción", owner);
        ReflectionTestUtils.setField(project, "id", UUID.randomUUID());
        Diagram diagram = new Diagram("Diagrama", DiagramType.GENERIC, project, "{}", 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(diagram, "version", 7L);

        DiagramResponse response = new DiagramMapper().toResponse(diagram);

        assertEquals(7L, response.version());
    }
}
