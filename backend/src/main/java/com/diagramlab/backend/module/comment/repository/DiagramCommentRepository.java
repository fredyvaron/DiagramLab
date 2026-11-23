package com.diagramlab.backend.module.comment.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.comment.entity.DiagramComment;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiagramCommentRepository extends JpaRepository<DiagramComment, UUID> {

    List<DiagramComment> findByDiagramIdOrderByCreatedAtDesc(UUID diagramId);

    Optional<DiagramComment> findByIdAndDiagramId(UUID id, UUID diagramId);
}
