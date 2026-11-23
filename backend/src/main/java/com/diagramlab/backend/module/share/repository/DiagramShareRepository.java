package com.diagramlab.backend.module.share.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.share.entity.DiagramShare;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiagramShareRepository extends JpaRepository<DiagramShare, UUID> {

    Optional<DiagramShare> findByToken(String token);

    List<DiagramShare> findByDiagramIdOrderByCreatedAtDesc(UUID diagramId);

    Optional<DiagramShare> findByIdAndDiagramId(UUID id, UUID diagramId);

    boolean existsByToken(String token);
}
