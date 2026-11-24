package com.diagramlab.backend.module.version.service;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.version.entity.DiagramVersion;
import com.diagramlab.backend.module.version.repository.DiagramVersionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JpaDiagramVersionRecorderTest {

    @Mock
    private DiagramVersionRepository versionRepository;

    @InjectMocks
    private JpaDiagramVersionRecorder recorder;

    @Test
    void recordCapturesPreviousDiagramStateAndActor() {
        Diagram diagram = diagram(3);
        UUID actorId = UUID.randomUUID();
        when(versionRepository.findByDiagramIdOrderByVersionNumberDesc(diagram.getId()))
                .thenReturn(List.of());

        recorder.record(diagram, actorId);

        ArgumentCaptor<DiagramVersion> captor = ArgumentCaptor.forClass(DiagramVersion.class);
        verify(versionRepository).save(captor.capture());
        DiagramVersion snapshot = captor.getValue();
        assertEquals(diagram, snapshot.getDiagram());
        assertEquals(3, snapshot.getVersionNumber());
        assertEquals(diagram.getName(), snapshot.getName());
        assertEquals(diagram.getType(), snapshot.getType());
        assertEquals(diagram.getContent(), snapshot.getContent());
        assertEquals(diagram.getSchemaVersion(), snapshot.getSchemaVersion());
        assertEquals(actorId, snapshot.getCreatedBy());
        assertNotNull(snapshot.getCreatedAt());
        verify(versionRepository, never()).deleteAll(any());
    }

    @Test
    void recordSkipsSnapshotWhenVersionAlreadyExists() {
        Diagram diagram = diagram(3);
        UUID actorId = UUID.randomUUID();
        when(versionRepository.existsByDiagramIdAndVersionNumber(diagram.getId(), 3)).thenReturn(true);

        recorder.record(diagram, actorId);

        verify(versionRepository).existsByDiagramIdAndVersionNumber(diagram.getId(), 3);
        verify(versionRepository, never()).save(any());
        verify(versionRepository, never()).findByDiagramIdOrderByVersionNumberDesc(any());
        verify(versionRepository, never()).deleteAll(any());
    }

    @Test
    void recordKeepsOnlyTwentyNewestVersions() {
        Diagram diagram = diagram(21);
        UUID actorId = UUID.randomUUID();
        List<DiagramVersion> existing = new ArrayList<>();
        for (int versionNumber = 20; versionNumber >= 0; versionNumber--) {
            existing.add(new DiagramVersion(diagram, versionNumber, "v" + versionNumber,
                    DiagramType.GENERIC, "{}", 1, actorId));
        }
        when(versionRepository.findByDiagramIdOrderByVersionNumberDesc(diagram.getId())).thenReturn(existing);

        recorder.record(diagram, actorId);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Iterable<DiagramVersion>> captor = ArgumentCaptor.forClass(Iterable.class);
        verify(versionRepository).deleteAll(captor.capture());
        List<DiagramVersion> deleted = new ArrayList<>();
        captor.getValue().forEach(deleted::add);
        assertEquals(1, deleted.size());
        assertEquals(0, deleted.get(0).getVersionNumber());
    }

    private Diagram diagram(long version) {
        Diagram diagram = new Diagram("Arquitectura", DiagramType.SOFTWARE_ARCHITECTURE,
                null, "{\"nodes\":[],\"edges\":[]}", 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(diagram, "version", version);
        return diagram;
    }
}
