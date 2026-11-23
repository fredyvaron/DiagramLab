package com.diagramlab.backend.module.realtime.service;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.repository.DiagramRepository;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.project.repository.ProjectRepository;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.module.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DiagramAccessService {

    private final DiagramRepository diagramRepository;
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;

    public DiagramAccessService(DiagramRepository diagramRepository,
                                ProjectRepository projectRepository,
                                UserRepository userRepository) {
        this.diagramRepository = diagramRepository;
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public boolean isOwnedBy(UUID diagramId, String email) {
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null || user.getId() == null) {
            return false;
        }
        Diagram diagram = diagramRepository.findById(diagramId).orElse(null);
        if (diagram == null || diagram.getProject() == null) {
            return false;
        }
        Project project = projectRepository.findById(diagram.getProject().getId()).orElse(null);
        return project != null
                && project.getOwner() != null
                && user.getId().equals(project.getOwner().getId());
    }
}
