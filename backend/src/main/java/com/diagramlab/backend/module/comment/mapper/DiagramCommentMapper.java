package com.diagramlab.backend.module.comment.mapper;

import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.comment.entity.DiagramComment;
import org.springframework.stereotype.Component;

@Component
public class DiagramCommentMapper {

    public DiagramCommentResponse toResponse(DiagramComment comment) {
        return new DiagramCommentResponse(
                comment.getId(),
                comment.getDiagram().getId(),
                comment.getAuthor().getId(),
                comment.getAuthor().getName(),
                comment.getAuthor().getEmail(),
                comment.getBody(),
                comment.isResolved(),
                comment.getCreatedAt()
        );
    }
}
