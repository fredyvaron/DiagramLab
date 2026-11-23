package com.diagramlab.backend.module.share.controller;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.share.entity.ShareRole;
import com.diagramlab.backend.module.share.exception.ExpiredShareException;
import com.diagramlab.backend.module.share.service.DiagramShareService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class PublicShareControllerTest {

    @Mock
    private DiagramShareService shareService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new PublicShareController(shareService)).build();
    }

    @Test
    void roleEndpointReturnsShareRole() throws Exception {
        when(shareService.getSharedRole("token")).thenReturn(ShareRole.EDITOR);

        mockMvc.perform(get("/api/v1/shared/token/role"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("EDITOR"))
                .andExpect(header().string("Cache-Control", "no-store"));

        verify(shareService).getSharedRole("token");
    }

    @Test
    void roleEndpointReturnsViewerRole() throws Exception {
        when(shareService.getSharedRole("viewer-token")).thenReturn(ShareRole.VIEWER);

        mockMvc.perform(get("/api/v1/shared/viewer-token/role"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("VIEWER"));
    }

    @Test
    void expiredShareReturnsForbiddenProblemDetailWithoutCaching() throws Exception {
        when(shareService.getSharedRole("expired-token")).thenThrow(new ExpiredShareException());

        mockMvc.perform(get("/api/v1/shared/expired-token/role"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("El enlace compartido ha expirado."))
                .andExpect(header().string("Cache-Control", "no-store"));
    }

    @Test
    void publicDiagramResponseIsNotCacheable() throws Exception {
        DiagramResponse diagram = new DiagramResponse(UUID.randomUUID(), "Diagrama", DiagramType.GENERIC,
                UUID.randomUUID(), "Proyecto", "{}", 1, null, null, 1L);
        when(shareService.getSharedDiagram("token")).thenReturn(diagram);

        mockMvc.perform(get("/api/v1/shared/token/diagram"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Diagrama"))
                .andExpect(header().string("Cache-Control", "no-store"));
    }
}
