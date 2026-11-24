package com.diagramlab.backend.module.version.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.version.entity.DiagramVersion;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiagramVersionRepository extends JpaRepository<DiagramVersion, UUID> {

    List<DiagramVersion> findByDiagramIdOrderByVersionNumberDesc(UUID diagramId);

    Optional<DiagramVersion> findByIdAndDiagramId(UUID id, UUID diagramId);

    boolean existsByDiagramIdAndVersionNumber(UUID diagramId, int versionNumber);
}
