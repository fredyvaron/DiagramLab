package com.diagramlab.backend.module.project.repository;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.project.entity.Project;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectRepository extends JpaRepository<Project, UUID> {

    List<Project> findByOwnerIdOrderByUpdatedAtDesc(UUID ownerId);

    Page<Project> findByOwnerIdOrderByUpdatedAtDesc(UUID ownerId, Pageable pageable);
}
