CREATE TABLE users (
    id          UUID PRIMARY KEY,
    name        VARCHAR(120)  NOT NULL,
    email       VARCHAR(255)  NOT NULL UNIQUE,
    password    VARCHAR(255)  NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE projects (
    id          UUID PRIMARY KEY,
    name        VARCHAR(150)  NOT NULL,
    description VARCHAR(1000),
    owner_id    UUID NOT NULL REFERENCES users (id),
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_projects_owner_id ON projects (owner_id);

CREATE TABLE diagrams (
    id             UUID PRIMARY KEY,
    name           VARCHAR(150)  NOT NULL,
    type           VARCHAR(40)   NOT NULL,
    project_id     UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    content        JSONB         NOT NULL,
    schema_version INTEGER       NOT NULL DEFAULT 1,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_diagrams_project_id ON diagrams (project_id);
