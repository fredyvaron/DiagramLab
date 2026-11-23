package com.diagramlab.backend.module.diagram.repository;

import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiagramRepository extends JpaRepository<Diagram, UUID> {

    List<Diagram> findByProjectIdOrderByUpdatedAtDesc(UUID projectId);

    Page<Diagram> findByProjectIdOrderByUpdatedAtDesc(UUID projectId, Pageable pageable);
}
