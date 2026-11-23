package com.diagramlab.backend.module.project.mapper;

import com.diagramlab.backend.module.project.dto.ProjectResponse;
import com.diagramlab.backend.module.project.entity.Project;
import org.springframework.stereotype.Component;

@Component
public class ProjectMapper {

    public ProjectResponse toResponse(Project project) {
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                project.getOwner().getId(),
                project.getOwner().getEmail(),
                project.getCreatedAt(),
                project.getUpdatedAt()
        );
    }
}
