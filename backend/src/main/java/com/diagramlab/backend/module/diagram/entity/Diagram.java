package com.diagramlab.backend.module.diagram.entity;

import java.time.Instant;
import java.util.UUID;

import com.diagramlab.backend.module.project.entity.Project;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

@Entity
@Table(name = "diagrams")
@EntityListeners(AuditingEntityListener.class)
public class Diagram {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 150)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private DiagramType type;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "content", columnDefinition = "jsonb", nullable = false)
    private String content;

    @Column(name = "schema_version", nullable = false)
    private Integer schemaVersion = 1;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Diagram() {
    }

    public Diagram(String name, DiagramType type, Project project, String content, Integer schemaVersion) {
        this.name = name;
        this.type = type;
        this.project = project;
        this.content = content;
        this.schemaVersion = schemaVersion == null ? 1 : schemaVersion;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public DiagramType getType() {
        return type;
    }

    public Project getProject() {
        return project;
    }

    public String getContent() {
        return content;
    }

    public Integer getSchemaVersion() {
        return schemaVersion;
    }

    public long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void update(String name, DiagramType type, String content, Integer schemaVersion) {
        this.name = name;
        this.type = type;
        this.content = content;
        this.schemaVersion = schemaVersion == null ? 1 : schemaVersion;
    }
}
