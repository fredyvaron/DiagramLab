package com.diagramlab.backend.module.diagram.service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.exception.DiagramNotFoundException;
import com.diagramlab.backend.exception.InvalidDiagramContentException;
import com.diagramlab.backend.module.diagram.dto.DiagramCreateRequest;
import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramSummaryResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.diagram.mapper.DiagramMapper;
import com.diagramlab.backend.module.diagram.repository.DiagramRepository;
import com.diagramlab.backend.module.project.dto.PagedResponse;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.project.service.ProjectService;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.security.AuthenticatedUser;
import com.diagramlab.backend.security.OwnershipGuard;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DiagramServiceTest {

    private static final String VALID_CONTENT = """
            {"version":1,"nodes":[{"id":"n1"}],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}
            """;

    @Mock
    private DiagramRepository diagramRepository;

    @Mock
    private DiagramMapper diagramMapper;

    @Mock
    private DiagramContentValidator contentValidator;

    @Mock
    private ProjectService projectService;

    @Mock
    private OwnershipGuard ownershipGuard;

    @Mock
    private DiagramVersionRecorder versionRecorder;

    @Mock
    private AuthenticatedUser authenticatedUser;

    @InjectMocks
    private DiagramService diagramService;

    @Test
    void createPersistsValidDiagramInOwnedProject() {
        Project project = project();
        when(projectService.findOwnedProject(project.getId())).thenReturn(project);
        when(diagramRepository.save(any(Diagram.class))).thenAnswer(invocation -> {
            Diagram saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", UUID.randomUUID());
            return saved;
        });
        when(diagramMapper.toResponse(any(Diagram.class))).thenAnswer(invocation -> response(invocation.getArgument(0)));

        DiagramResponse response = diagramService.create(new DiagramCreateRequest(
                "  Arquitectura  ", DiagramType.SOFTWARE_ARCHITECTURE, project.getId(), VALID_CONTENT, 1));

        assertEquals("Arquitectura", response.name());
        assertEquals(project.getId(), response.projectId());
        assertEquals(0L, response.version());
        verify(contentValidator).validate(VALID_CONTENT);
        verify(ownershipGuard, never()).assertOwner(any());
    }

    @Test
    void createRejectsInvalidContentBeforeSaving() {
        Project project = project();
        when(projectService.findOwnedProject(project.getId())).thenReturn(project);
        doThrow(new InvalidDiagramContentException("el JSON no es válido"))
                .when(contentValidator).validate("no-json");
        DiagramCreateRequest request = new DiagramCreateRequest(
                "Arquitectura", DiagramType.SOFTWARE_ARCHITECTURE, project.getId(), "no-json", 1);

        assertThrows(InvalidDiagramContentException.class, () -> diagramService.create(request));

        verify(diagramRepository, never()).save(any(Diagram.class));
    }

    @Test
    void listByProjectVerifiesProjectOwnership() {
        Project project = project();
        Diagram diagram = new Diagram(
                "Arquitectura", DiagramType.SOFTWARE_ARCHITECTURE, project, VALID_CONTENT, 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        when(projectService.findOwnedProject(project.getId())).thenReturn(project);
        when(diagramRepository.findByProjectIdOrderByUpdatedAtDesc(project.getId()))
                .thenReturn(List.of(diagram));
        when(diagramMapper.toSummaryResponse(diagram)).thenAnswer(invocation -> {
            Diagram value = invocation.getArgument(0);
            return new DiagramSummaryResponse(value.getId(), value.getName(), value.getType(),
                    project.getId(), value.getSchemaVersion(), value.getCreatedAt(), value.getUpdatedAt());
        });

        var summaries = diagramService.listByProject(project.getId());

        assertEquals(1, summaries.size());
        assertEquals(diagram.getId(), summaries.get(0).id());
        verify(projectService).findOwnedProject(project.getId());
    }

    @Test
    void listByProjectPagedReturnsMetadataAndUsesOwnedProject() {
        Project project = project();
        Diagram diagram = new Diagram(
                "Arquitectura", DiagramType.SOFTWARE_ARCHITECTURE, project, VALID_CONTENT, 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        when(projectService.findOwnedProject(project.getId())).thenReturn(project);
        when(diagramRepository.findByProjectIdOrderByUpdatedAtDesc(project.getId(), PageRequest.of(1, 5)))
                .thenReturn(new PageImpl<>(List.of(diagram), PageRequest.of(1, 5), 12));
        when(diagramMapper.toSummaryResponse(diagram)).thenReturn(new DiagramSummaryResponse(
                diagram.getId(), diagram.getName(), diagram.getType(), project.getId(), 1, null, null));

        PagedResponse<DiagramSummaryResponse> result = diagramService.listByProject(project.getId(), 1, 5);

        assertEquals(1, result.items().size());
        assertEquals(12L, result.total());
        assertEquals(1, result.page());
        assertEquals(5, result.size());
        verify(projectService).findOwnedProject(project.getId());
    }

    @Test
    void getByIdChecksOwnership() {
        Diagram diagram = diagram();
        when(diagramRepository.findById(diagram.getId())).thenReturn(Optional.of(diagram));
        when(diagramMapper.toResponse(diagram)).thenReturn(response(diagram));

        DiagramResponse response = diagramService.getById(diagram.getId());

        assertEquals(diagram.getId(), response.id());
        verify(ownershipGuard).assertOwner(diagram.getProject().getOwner());
    }

    @Test
    void getByIdThrowsWhenDiagramDoesNotExist() {
        UUID id = UUID.randomUUID();
        when(diagramRepository.findById(id)).thenReturn(Optional.empty());

        assertThrows(DiagramNotFoundException.class, () -> diagramService.getById(id));
    }

    @Test
    void getBySharedLinkSkipsOwnershipCheck() {
        Diagram diagram = diagram();
        when(diagramRepository.findById(diagram.getId())).thenReturn(Optional.of(diagram));
        when(diagramMapper.toResponse(diagram)).thenReturn(response(diagram));

        DiagramResponse response = diagramService.getBySharedLink(diagram.getId());

        assertEquals(diagram.getId(), response.id());
        verify(ownershipGuard, never()).assertOwner(any());
    }

    @Test
    void updateReplacesDiagramDataAndRecordsSnapshotBeforeSaving() {
        Diagram diagram = diagram();
        UUID actorId = UUID.randomUUID();
        when(diagramRepository.findById(diagram.getId())).thenReturn(Optional.of(diagram));
        when(authenticatedUser.currentUser()).thenReturn(user(actorId));
        when(diagramRepository.saveAndFlush(diagram)).thenReturn(diagram);
        when(diagramMapper.toResponse(diagram)).thenReturn(response(diagram));
        String newContent = """
                {"version":2,"nodes":[{"id":"n2"}],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}
                """;
        DiagramUpdateRequest request = new DiagramUpdateRequest(
                "Nuevo nombre", DiagramType.MIND_MAP, newContent, 2);

        diagramService.update(diagram.getId(), request);

        assertEquals("Nuevo nombre", diagram.getName());
        assertEquals(DiagramType.MIND_MAP, diagram.getType());
        assertEquals(newContent, diagram.getContent());
        assertEquals(2, diagram.getSchemaVersion());
        verify(contentValidator).validate(newContent);
        verify(ownershipGuard).assertOwner(any());
        InOrder order = inOrder(versionRecorder, diagramRepository);
        order.verify(versionRecorder).record(diagram, actorId);
        order.verify(diagramRepository).saveAndFlush(diagram);
    }

    @Test
    void updateRejectsMismatchedExpectedVersionBeforeRecordingSnapshot() {
        Diagram diagram = diagram();
        when(diagramRepository.findById(diagram.getId())).thenReturn(Optional.of(diagram));
        when(authenticatedUser.currentUser()).thenReturn(user(UUID.randomUUID()));
        DiagramUpdateRequest request = new DiagramUpdateRequest(
                "Nuevo nombre", DiagramType.MIND_MAP, VALID_CONTENT, 1, 5L);

        assertThrows(OptimisticLockingFailureException.class,
                () -> diagramService.update(diagram.getId(), request));

        verify(versionRecorder, never()).record(any(), any());
        verify(diagramRepository, never()).saveAndFlush(any());
    }

    @Test
    void updateAcceptsMatchingExpectedVersion() {
        Diagram diagram = diagram();
        when(diagramRepository.findById(diagram.getId())).thenReturn(Optional.of(diagram));
        when(authenticatedUser.currentUser()).thenReturn(user(UUID.randomUUID()));
        when(diagramRepository.saveAndFlush(diagram)).thenReturn(diagram);
        when(diagramMapper.toResponse(diagram)).thenReturn(response(diagram));

        diagramService.update(diagram.getId(),
                new DiagramUpdateRequest("Nombre", DiagramType.GENERIC, VALID_CONTENT, 1, 0L));

        verify(versionRecorder).record(any(), any());
    }

    @Test
    void updateSharedUsesShareCreatorAsSnapshotActorWithoutOwnershipCheck() {
        Diagram diagram = diagram();
        UUID actorId = UUID.randomUUID();
        when(diagramRepository.findById(diagram.getId())).thenReturn(Optional.of(diagram));
        when(diagramRepository.saveAndFlush(diagram)).thenReturn(diagram);
        when(diagramMapper.toResponse(diagram)).thenReturn(response(diagram));

        diagramService.updateShared(diagram.getId(),
                new DiagramUpdateRequest("Nombre", DiagramType.GENERIC, VALID_CONTENT, 1), actorId);

        verify(versionRecorder).record(diagram, actorId);
        verify(ownershipGuard, never()).assertOwner(any());
    }

    @Test
    void deleteRemovesOwnedDiagram() {
        Diagram diagram = diagram();
        when(diagramRepository.findById(diagram.getId())).thenReturn(Optional.of(diagram));

        diagramService.delete(diagram.getId());

        verify(ownershipGuard).assertOwner(any());
        verify(diagramRepository).delete(diagram);
    }

    private User user(UUID id) {
        User user = new User("Ana", "ana@example.com", "hash");
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private Project project() {
        User owner = user(UUID.randomUUID());
        Project project = new Project("Proyecto A", "Descripción", owner);
        ReflectionTestUtils.setField(project, "id", UUID.randomUUID());
        return project;
    }

    private Diagram diagram() {
        Diagram diagram = new Diagram(
                "Arquitectura", DiagramType.SOFTWARE_ARCHITECTURE, project(), VALID_CONTENT, 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        return diagram;
    }

    private DiagramResponse response(Diagram diagram) {
        return new DiagramResponse(
                diagram.getId(), diagram.getName(), diagram.getType(), diagram.getProject().getId(),
                diagram.getProject().getName(), diagram.getContent(), diagram.getSchemaVersion(),
                diagram.getCreatedAt(), diagram.getUpdatedAt(), diagram.getVersion());
    }
}
