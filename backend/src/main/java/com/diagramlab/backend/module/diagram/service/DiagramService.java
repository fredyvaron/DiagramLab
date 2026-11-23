package com.diagramlab.backend.module.diagram.service;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.exception.DiagramNotFoundException;
import com.diagramlab.backend.module.diagram.dto.DiagramCreateRequest;
import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramSummaryResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.mapper.DiagramMapper;
import com.diagramlab.backend.module.diagram.repository.DiagramRepository;
import com.diagramlab.backend.module.project.dto.PagedResponse;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.project.service.ProjectService;
import com.diagramlab.backend.security.AuthenticatedUser;
import com.diagramlab.backend.security.OwnershipGuard;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DiagramService {

    private final DiagramRepository diagramRepository;
    private final DiagramMapper diagramMapper;
    private final DiagramContentValidator contentValidator;
    private final ProjectService projectService;
    private final OwnershipGuard ownershipGuard;
    private final DiagramVersionRecorder versionRecorder;
    private final AuthenticatedUser authenticatedUser;

    public DiagramService(DiagramRepository diagramRepository,
                          DiagramMapper diagramMapper,
                          DiagramContentValidator contentValidator,
                          ProjectService projectService,
                          OwnershipGuard ownershipGuard,
                          DiagramVersionRecorder versionRecorder,
                          AuthenticatedUser authenticatedUser) {
        this.diagramRepository = diagramRepository;
        this.diagramMapper = diagramMapper;
        this.contentValidator = contentValidator;
        this.projectService = projectService;
        this.ownershipGuard = ownershipGuard;
        this.versionRecorder = versionRecorder;
        this.authenticatedUser = authenticatedUser;
    }

    @Transactional
    public DiagramResponse create(DiagramCreateRequest request) {
        Project project = projectService.findOwnedProject(request.projectId());
        contentValidator.validate(request.content());
        Diagram diagram = new Diagram(
                request.name().trim(),
                request.type(),
                project,
                request.content(),
                request.schemaVersion()
        );
        return diagramMapper.toResponse(diagramRepository.save(diagram));
    }

    @Transactional(readOnly = true)
    public List<DiagramSummaryResponse> listByProject(UUID projectId) {
        projectService.findOwnedProject(projectId);
        return diagramRepository.findByProjectIdOrderByUpdatedAtDesc(projectId).stream()
                .map(diagramMapper::toSummaryResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<DiagramSummaryResponse> listByProject(UUID projectId, Integer page, Integer size) {
        projectService.findOwnedProject(projectId);
        int pageNumber = PagedResponse.normalizePage(page);
        int pageSize = PagedResponse.normalizeSize(size);
        Page<Diagram> result = diagramRepository.findByProjectIdOrderByUpdatedAtDesc(
                projectId, PageRequest.of(pageNumber, pageSize));
        return new PagedResponse<>(
                result.getContent().stream().map(diagramMapper::toSummaryResponse).toList(),
                result.getTotalElements(),
                pageNumber,
                pageSize
        );
    }

    @Transactional(readOnly = true)
    public DiagramResponse getById(UUID id) {
        return diagramMapper.toResponse(findOwnedDiagram(id));
    }

    @Transactional(readOnly = true)
    public DiagramResponse getBySharedLink(UUID id) {
        return diagramMapper.toResponse(findDiagram(id));
    }

    @Transactional(readOnly = true)
    public Diagram findDiagram(UUID id) {
        return diagramRepository.findById(id)
                .orElseThrow(() -> new DiagramNotFoundException(id));
    }

    @Transactional(readOnly = true)
    public Diagram findOwnedDiagram(UUID id) {
        Diagram diagram = findDiagram(id);
        ownershipGuard.assertOwner(diagram.getProject().getOwner());
        return diagram;
    }

    @Transactional
    public DiagramResponse update(UUID id, DiagramUpdateRequest request) {
        Diagram diagram = findOwnedDiagram(id);
        return applyUpdate(diagram, request, authenticatedUser.currentUser().getId());
    }

    @Transactional
    public DiagramResponse updateShared(UUID id, DiagramUpdateRequest request, UUID actorId) {
        return applyUpdate(findDiagram(id), request, actorId);
    }

    private DiagramResponse applyUpdate(Diagram diagram, DiagramUpdateRequest request, UUID actorId) {
        contentValidator.validate(request.content());
        assertExpectedVersion(diagram, request.expectedVersion());
        versionRecorder.record(diagram, actorId);
        diagram.update(
                request.name().trim(),
                request.type(),
                request.content(),
                request.schemaVersion()
        );
        return diagramMapper.toResponse(diagramRepository.saveAndFlush(diagram));
    }

    private void assertExpectedVersion(Diagram diagram, Long expectedVersion) {
        if (expectedVersion != null && diagram.getVersion() != expectedVersion) {
            throw new OptimisticLockingFailureException(
                    "El diagrama ha cambiado: se esperaba la versión " + expectedVersion
                            + " pero la actual es " + diagram.getVersion());
        }
    }

    @Transactional
    public void delete(UUID id) {
        Diagram diagram = findOwnedDiagram(id);
        diagramRepository.delete(diagram);
    }
}
