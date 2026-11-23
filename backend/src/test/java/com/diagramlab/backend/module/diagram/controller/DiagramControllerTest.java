package com.diagramlab.backend.module.diagram.controller;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.dto.DiagramSummaryResponse;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.project.dto.PagedResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DiagramControllerTest {

    @Mock
    private DiagramService diagramService;

    @InjectMocks
    private DiagramController diagramController;

    @Test
    void listByProjectWithoutPaginationParamsKeepsLegacyListBody() {
        UUID projectId = UUID.randomUUID();
        List<DiagramSummaryResponse> summaries = List.of(new DiagramSummaryResponse(
                UUID.randomUUID(), "Diagrama", null, projectId, 1, null, null));
        when(diagramService.listByProject(projectId)).thenReturn(summaries);

        ResponseEntity<?> response = diagramController.listByProject(projectId, null, null);

        assertInstanceOf(List.class, response.getBody());
        assertEquals(summaries, response.getBody());
        verify(diagramService).listByProject(projectId);
    }

    @Test
    void listByProjectWithPaginationParamsReturnsPagedBody() {
        UUID projectId = UUID.randomUUID();
        PagedResponse<DiagramSummaryResponse> paged = new PagedResponse<>(List.of(), 0L, 0, 10);
        when(diagramService.listByProject(projectId, 0, 10)).thenReturn(paged);

        ResponseEntity<?> response = diagramController.listByProject(projectId, 0, 10);

        assertInstanceOf(PagedResponse.class, response.getBody());
        assertEquals(paged, response.getBody());
        verify(diagramService).listByProject(projectId, 0, 10);
    }
}
