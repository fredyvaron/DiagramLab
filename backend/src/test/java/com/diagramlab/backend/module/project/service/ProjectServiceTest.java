package com.diagramlab.backend.module.project.service;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.exception.ProjectNotFoundException;
import com.diagramlab.backend.module.project.dto.PagedResponse;
import com.diagramlab.backend.module.project.dto.ProjectCreateRequest;
import com.diagramlab.backend.module.project.dto.ProjectResponse;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.project.mapper.ProjectMapper;
import com.diagramlab.backend.module.project.repository.ProjectRepository;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.security.AuthenticatedUser;
import com.diagramlab.backend.security.OwnershipGuard;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectServiceTest {

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private ProjectMapper projectMapper;

    @Mock
    private AuthenticatedUser authenticatedUser;

    @Mock
    private OwnershipGuard ownershipGuard;

    @InjectMocks
    private ProjectService projectService;

    @Test
    void createAssignsAuthenticatedUserAsOwner() {
        User owner = user(UUID.randomUUID());
        when(authenticatedUser.currentUser()).thenReturn(owner);
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> {
            Project saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", UUID.randomUUID());
            return saved;
        });
        when(projectMapper.toResponse(any(Project.class))).thenAnswer(invocation -> {
            Project saved = invocation.getArgument(0);
            return new ProjectResponse(saved.getId(), saved.getName(), saved.getDescription(),
                    saved.getOwner().getId(), saved.getOwner().getEmail(), null, null);
        });

        ProjectResponse response = projectService.create(new ProjectCreateRequest("  Proyecto A ", "  Desc  "));

        assertEquals("Proyecto A", response.name());
        assertEquals(owner.getId(), response.ownerId());

        ArgumentCaptor<Project> captor = ArgumentCaptor.forClass(Project.class);
        verify(projectRepository).save(captor.capture());
        assertEquals("Proyecto A", captor.getValue().getName());
        assertEquals("Desc", captor.getValue().getDescription());
        assertEquals(owner, captor.getValue().getOwner());
    }

    @Test
    void listMineOnlyQueriesProjectsOfAuthenticatedUser() {
        User owner = user(UUID.randomUUID());
        Project project = project(UUID.randomUUID(), owner);
        when(authenticatedUser.currentUser()).thenReturn(owner);
        when(projectRepository.findByOwnerIdOrderByUpdatedAtDesc(owner.getId())).thenReturn(List.of(project));
        when(projectMapper.toResponse(project)).thenReturn(new ProjectResponse(
                project.getId(), project.getName(), null, owner.getId(), owner.getEmail(), null, null));

        List<ProjectResponse> result = projectService.listMine();

        assertEquals(1, result.size());
        assertEquals(project.getId(), result.get(0).id());
        verify(projectRepository).findByOwnerIdOrderByUpdatedAtDesc(owner.getId());
    }

    @Test
    void listMinePagedReturnsItemsAndTotals() {
        User owner = user(UUID.randomUUID());
        Project project = project(UUID.randomUUID(), owner);
        when(authenticatedUser.currentUser()).thenReturn(owner);
        when(projectRepository.findByOwnerIdOrderByUpdatedAtDesc(owner.getId(), PageRequest.of(0, 5)))
                .thenReturn(new PageImpl<>(List.of(project), PageRequest.of(0, 5), 12));
        when(projectMapper.toResponse(project)).thenReturn(new ProjectResponse(
                project.getId(), project.getName(), null, owner.getId(), owner.getEmail(), null, null));

        PagedResponse<ProjectResponse> result = projectService.listMine(0, 5);

        assertEquals(1, result.items().size());
        assertEquals(12L, result.total());
        assertEquals(0, result.page());
        assertEquals(5, result.size());
    }

    @Test
    void getByIdChecksOwnershipBeforeReturningProject() {
        User owner = user(UUID.randomUUID());
        Project project = project(UUID.randomUUID(), owner);
        when(projectRepository.findById(project.getId())).thenReturn(java.util.Optional.of(project));
        when(projectMapper.toResponse(project)).thenReturn(new ProjectResponse(
                project.getId(), project.getName(), null, owner.getId(), owner.getEmail(), null, null));

        ProjectResponse response = projectService.getById(project.getId());

        assertEquals(project.getId(), response.id());
        verify(ownershipGuard).assertOwner(owner);
    }

    @Test
    void getByIdThrowsWhenProjectDoesNotExist() {
        UUID id = UUID.randomUUID();
        when(projectRepository.findById(id)).thenReturn(java.util.Optional.empty());

        assertThrows(ProjectNotFoundException.class, () -> projectService.getById(id));

        verify(ownershipGuard, never()).assertOwner(any());
    }

    private User user(UUID id) {
        User user = new User("Ana", "ana@example.com", "hash");
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private Project project(UUID id, User owner) {
        Project project = new Project("Proyecto A", "Descripción", owner);
        ReflectionTestUtils.setField(project, "id", id);
        return project;
    }
}
