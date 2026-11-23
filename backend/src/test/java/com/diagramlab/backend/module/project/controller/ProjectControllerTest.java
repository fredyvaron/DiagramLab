package com.diagramlab.backend.module.project.controller;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.project.dto.PagedResponse;
import com.diagramlab.backend.module.project.dto.ProjectResponse;
import com.diagramlab.backend.module.project.service.ProjectService;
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
class ProjectControllerTest {

    @Mock
    private ProjectService projectService;

    @InjectMocks
    private ProjectController projectController;

    @Test
    void listMineWithoutPaginationParamsKeepsLegacyListBody() {
        List<ProjectResponse> projects = List.of(new ProjectResponse(
                UUID.randomUUID(), "Proyecto A", null, UUID.randomUUID(), "ana@example.com", null, null));
        when(projectService.listMine()).thenReturn(projects);

        ResponseEntity<?> response = projectController.listMine(null, null);

        assertInstanceOf(List.class, response.getBody());
        assertEquals(projects, response.getBody());
        verify(projectService).listMine();
    }

    @Test
    void listMineWithPaginationParamsReturnsPagedBody() {
        PagedResponse<ProjectResponse> paged = new PagedResponse<>(List.of(), 0L, 2, 15);
        when(projectService.listMine(2, 15)).thenReturn(paged);

        ResponseEntity<?> response = projectController.listMine(2, 15);

        assertInstanceOf(PagedResponse.class, response.getBody());
        assertEquals(paged, response.getBody());
        verify(projectService).listMine(2, 15);
    }
}
