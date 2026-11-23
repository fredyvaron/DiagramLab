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
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final ProjectMapper projectMapper;
    private final AuthenticatedUser authenticatedUser;
    private final OwnershipGuard ownershipGuard;

    public ProjectService(ProjectRepository projectRepository,
                          ProjectMapper projectMapper,
                          AuthenticatedUser authenticatedUser,
                          OwnershipGuard ownershipGuard) {
        this.projectRepository = projectRepository;
        this.projectMapper = projectMapper;
        this.authenticatedUser = authenticatedUser;
        this.ownershipGuard = ownershipGuard;
    }

    @Transactional
    public ProjectResponse create(ProjectCreateRequest request) {
        User owner = authenticatedUser.currentUser();
        Project project = new Project(
                request.name().trim(),
                request.description() == null ? null : request.description().trim(),
                owner
        );
        return projectMapper.toResponse(projectRepository.save(project));
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> listMine() {
        User user = authenticatedUser.currentUser();
        return projectRepository.findByOwnerIdOrderByUpdatedAtDesc(user.getId())
                .stream()
                .map(projectMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<ProjectResponse> listMine(Integer page, Integer size) {
        User user = authenticatedUser.currentUser();
        int pageNumber = PagedResponse.normalizePage(page);
        int pageSize = PagedResponse.normalizeSize(size);
        Page<Project> result = projectRepository.findByOwnerIdOrderByUpdatedAtDesc(
                user.getId(), PageRequest.of(pageNumber, pageSize));
        return new PagedResponse<>(
                result.getContent().stream().map(projectMapper::toResponse).toList(),
                result.getTotalElements(),
                pageNumber,
                pageSize
        );
    }

    @Transactional(readOnly = true)
    public ProjectResponse getById(UUID id) {
        return projectMapper.toResponse(findOwnedProject(id));
    }

    @Transactional(readOnly = true)
    public Project findOwnedProject(UUID id) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new ProjectNotFoundException(id));
        ownershipGuard.assertOwner(project.getOwner());
        return project;
    }
}
