package com.diagramlab.backend.module.export.service;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.export.dto.ExportPreparationRequest;
import com.diagramlab.backend.module.export.dto.ExportPreparationResponse;
import com.diagramlab.backend.module.export.entity.ExportFormat;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExportServiceTest {

    @Mock
    private DiagramService diagramService;

    @InjectMocks
    private ExportService exportService;

    @Test
    void prepareReturnsCanonicalContentAndSafeFileName() {
        Diagram diagram = new Diagram(
                "Arquitectura de Pagos!", DiagramType.SOFTWARE_ARCHITECTURE, null, "{\"nodes\":[],\"edges\":[]}", 2);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);

        ExportPreparationResponse response = exportService.prepare(
                diagram.getId(), new ExportPreparationRequest(ExportFormat.PNG));

        assertEquals(diagram.getId(), response.diagramId());
        assertEquals("Arquitectura de Pagos!", response.name());
        assertEquals(DiagramType.SOFTWARE_ARCHITECTURE, response.type());
        assertEquals(2, response.schemaVersion());
        assertEquals(ExportFormat.PNG, response.format());
        assertEquals(diagram.getContent(), response.content());
        assertEquals("arquitectura-de-pagos.png", response.suggestedFileName());
        assertNotNull(response.preparedAt());
        verify(diagramService).findOwnedDiagram(diagram.getId());
    }

    @Test
    void prepareUsesDefaultNameWhenDiagramNameHasNoAlphanumericCharacters() {
        Diagram diagram = new Diagram("!!!", DiagramType.GENERIC, null, "{}", 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);

        ExportPreparationResponse response = exportService.prepare(
                diagram.getId(), new ExportPreparationRequest(ExportFormat.JSON));

        assertEquals("diagrama.json", response.suggestedFileName());
    }
}
