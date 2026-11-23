ALTER TABLE diagrams
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE diagram_versions (
    id             UUID PRIMARY KEY,
    diagram_id     UUID NOT NULL REFERENCES diagrams (id) ON DELETE CASCADE,
    version_number INTEGER       NOT NULL,
    name           VARCHAR(150) NOT NULL,
    type           VARCHAR(40)  NOT NULL,
    content        JSONB        NOT NULL,
    schema_version INTEGER       NOT NULL DEFAULT 1,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by     UUID         NOT NULL REFERENCES users (id)
);

CREATE INDEX idx_diagram_versions_diagram_version ON diagram_versions (diagram_id, version_number DESC);

CREATE TABLE diagram_comments (
    id         UUID PRIMARY KEY,
    diagram_id UUID         NOT NULL REFERENCES diagrams (id) ON DELETE CASCADE,
    author_id  UUID         NOT NULL REFERENCES users (id),
    body       VARCHAR(2000) NOT NULL,
    resolved   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_diagram_comments_diagram_created ON diagram_comments (diagram_id, created_at DESC);

CREATE TABLE diagram_shares (
    id         UUID PRIMARY KEY,
    diagram_id UUID        NOT NULL REFERENCES diagrams (id) ON DELETE CASCADE,
    token      VARCHAR(64) NOT NULL UNIQUE,
    role       VARCHAR(16) NOT NULL CHECK (role IN ('VIEWER', 'COMMENTER', 'EDITOR')),
    created_by UUID        NOT NULL REFERENCES users (id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_diagram_shares_diagram_id ON diagram_shares (diagram_id);
