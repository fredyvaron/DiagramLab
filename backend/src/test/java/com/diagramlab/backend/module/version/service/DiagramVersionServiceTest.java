package com.diagramlab.backend.module.version.service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.version.dto.DiagramVersionSummaryResponse;
import com.diagramlab.backend.module.version.entity.DiagramVersion;
import com.diagramlab.backend.module.version.exception.DiagramVersionNotFoundException;
import com.diagramlab.backend.module.version.mapper.DiagramVersionMapper;
import com.diagramlab.backend.module.version.repository.DiagramVersionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DiagramVersionServiceTest {

    @Mock
    private DiagramVersionRepository versionRepository;

    @Mock
    private DiagramVersionMapper versionMapper;

    @Mock
    private DiagramService diagramService;

    @InjectMocks
    private DiagramVersionService versionService;

    @Test
    void listChecksOwnershipAndReturnsSummaries() {
        UUID diagramId = UUID.randomUUID();
        DiagramVersion version = snapshot(3, "Versión 3");
        DiagramVersionSummaryResponse summary = new DiagramVersionSummaryResponse(
                version.getId(), 3, "Versión 3", version.getCreatedAt());
        when(versionRepository.findByDiagramIdOrderByVersionNumberDesc(diagramId)).thenReturn(List.of(version));
        when(versionMapper.toSummaryResponse(version)).thenReturn(summary);

        List<DiagramVersionSummaryResponse> result = versionService.list(diagramId);

        assertEquals(List.of(summary), result);
        verify(diagramService).findOwnedDiagram(diagramId);
    }

    @Test
    void restoreAppliesSnapshotContentAndGeneratesNewSnapshotThroughUpdate() {
        UUID diagramId = UUID.randomUUID();
        DiagramVersion version = snapshot(2, "Versión anterior");
        DiagramResponse expected = new DiagramResponse(diagramId, "Versión anterior", DiagramType.GENERIC,
                UUID.randomUUID(), "Proyecto", version.getContent(), version.getSchemaVersion(), null, null, 3L);
        when(versionRepository.findByIdAndDiagramId(version.getId(), diagramId)).thenReturn(Optional.of(version));
        when(diagramService.update(eq(diagramId), any(DiagramUpdateRequest.class))).thenReturn(expected);

        DiagramResponse response = versionService.restore(diagramId, version.getId());

        assertEquals(expected, response);
        ArgumentCaptor<DiagramUpdateRequest> captor = ArgumentCaptor.forClass(DiagramUpdateRequest.class);
        verify(diagramService).update(eq(diagramId), captor.capture());
        DiagramUpdateRequest request = captor.getValue();
        assertEquals(version.getName(), request.name());
        assertEquals(version.getType(), request.type());
        assertEquals(version.getContent(), request.content());
        assertEquals(version.getSchemaVersion(), request.schemaVersion());
        assertEquals(null, request.expectedVersion());
        verify(diagramService).findOwnedDiagram(diagramId);
    }

    @Test
    void restoreRejectsVersionFromAnotherDiagram() {
        UUID diagramId = UUID.randomUUID();
        UUID versionId = UUID.randomUUID();
        when(versionRepository.findByIdAndDiagramId(versionId, diagramId)).thenReturn(Optional.empty());

        assertThrows(DiagramVersionNotFoundException.class,
                () -> versionService.restore(diagramId, versionId));

        verify(diagramService, never()).update(any(), any());
    }

    private DiagramVersion snapshot(int versionNumber, String name) {
        DiagramVersion version = new DiagramVersion(
                new Diagram(name, DiagramType.GENERIC, null, "{}", 1),
                versionNumber,
                name,
                DiagramType.GENERIC,
                "{\"nodes\":[],\"edges\":[]}",
                1,
                UUID.randomUUID()
        );
        ReflectionTestUtils.setField(version, "id", UUID.randomUUID());
        return version;
    }
}
