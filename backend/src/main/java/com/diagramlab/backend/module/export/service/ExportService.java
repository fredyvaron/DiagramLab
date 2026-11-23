package com.diagramlab.backend.module.export.service;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.export.dto.ExportPreparationRequest;
import com.diagramlab.backend.module.export.dto.ExportPreparationResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ExportService {

    private final DiagramService diagramService;

    public ExportService(DiagramService diagramService) {
        this.diagramService = diagramService;
    }

    @Transactional(readOnly = true)
    public ExportPreparationResponse prepare(UUID diagramId, ExportPreparationRequest request) {
        Diagram diagram = diagramService.findOwnedDiagram(diagramId);
        String extension = request.format().name().toLowerCase(Locale.ROOT);
        return new ExportPreparationResponse(
                diagram.getId(),
                diagram.getName(),
                diagram.getType(),
                diagram.getSchemaVersion(),
                request.format(),
                diagram.getContent(),
                suggestedFileName(diagram.getName(), extension),
                Instant.now()
        );
    }

    private String suggestedFileName(String name, String extension) {
        String slug = name.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (slug.isBlank()) {
            slug = "diagrama";
        }
        return slug + "." + extension;
    }
}
