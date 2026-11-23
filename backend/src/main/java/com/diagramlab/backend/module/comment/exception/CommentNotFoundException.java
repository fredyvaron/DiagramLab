package com.diagramlab.backend.module.comment.exception;

import java.util.UUID;

import com.diagramlab.backend.exception.DiagramNotFoundException;

public class CommentNotFoundException extends DiagramNotFoundException {

    private final UUID commentId;

    public CommentNotFoundException(UUID commentId) {
        super(commentId);
        this.commentId = commentId;
    }

    @Override
    public String getMessage() {
        return "No se encontró el comentario " + commentId;
    }
}
