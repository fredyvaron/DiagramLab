# AGENTS.md

# DiagramLab - Project Guidelines

## Project overview
DiagramLab is a web platform for creating:
- Software architecture diagrams.
- UML class diagrams.
- Concept maps.
- Future process and database diagrams.

## Architecture
- Frontend: React, TypeScript, Vite.
- Visual editor: @xyflow/react.
- State management: Zustand.
- UI: Tailwind CSS and shadcn/ui.
- Backend: Java 21 and Spring Boot.
- Database: PostgreSQL.
- Persistence: PostgreSQL JSONB for diagram documents.
- Communication: REST API using JSON.

## Development rules
- Use clean and modular architecture.
- Apply separation of concerns.
- Keep frontend and backend independent.
- Use reusable React components.
- Create custom nodes for every diagram type.
- Avoid duplicating canvas functionality.
- Use DTOs in backend APIs.
- Validate all incoming requests.
- Use meaningful names in English.
- Never expose secrets or credentials.
- Never edit generated files manually.

## Diagram editor rules
- Every node must have a unique ID.
- Every edge must have a unique ID.
- Nodes must preserve their positions.
- Save node data, edges and viewport.
- Support restoring diagrams from persisted JSON.
- Each diagram type must have its own validation rules.

## Quality requirements
- Generate unit tests for important business logic.
- Handle API errors correctly.
- Keep TypeScript types strict.
- Do not leave unfinished TODO implementations.
- Do not claim features are implemented if they are not.
- Verify builds after each major change.

## Workflow
1. Analyze before implementing.
2. Propose a plan for every major feature.
3. Implement one feature at a time.
4. Test the implementation.
5. Explain modified files and remaining limitations.
