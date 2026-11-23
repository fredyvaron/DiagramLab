package com.diagramlab.backend.module.comment.entity;

import java.time.Instant;
import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "diagram_comments")
public class DiagramComment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "diagram_id", nullable = false)
    private Diagram diagram;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @Column(nullable = false, length = 2000)
    private String body;

    @Column(nullable = false)
    private boolean resolved;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DiagramComment() {
    }

    public DiagramComment(Diagram diagram, User author, String body) {
        this.diagram = diagram;
        this.author = author;
        this.body = body;
        this.resolved = false;
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public Diagram getDiagram() {
        return diagram;
    }

    public User getAuthor() {
        return author;
    }

    public String getBody() {
        return body;
    }

    public boolean isResolved() {
        return resolved;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void resolve() {
        this.resolved = true;
    }
}
