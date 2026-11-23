package com.diagramlab.backend.module.version.mapper;

import com.diagramlab.backend.module.version.dto.DiagramVersionSummaryResponse;
import com.diagramlab.backend.module.version.entity.DiagramVersion;
import org.springframework.stereotype.Component;

@Component
public class DiagramVersionMapper {

    public DiagramVersionSummaryResponse toSummaryResponse(DiagramVersion version) {
        return new DiagramVersionSummaryResponse(
                version.getId(),
                version.getVersionNumber(),
                version.getName(),
                version.getCreatedAt()
        );
    }
}
