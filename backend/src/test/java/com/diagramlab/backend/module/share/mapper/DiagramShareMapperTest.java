package com.diagramlab.backend.module.share.mapper;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.share.dto.ShareResponse;
import com.diagramlab.backend.module.share.entity.DiagramShare;
import com.diagramlab.backend.module.share.entity.ShareRole;
import com.diagramlab.backend.module.user.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DiagramShareMapperTest {

    private static final UUID DIAGRAM_ID = UUID.fromString("7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40");
    private static final String TOKEN = "share-token-123";

    @Test
    void buildsEditorUrlWithRealDiagramIdAndTokenInFragment() {
        DiagramShare share = share(TOKEN);
        String expected = "http://localhost:5173/editor/" + DIAGRAM_ID + "#share=" + TOKEN;

        ShareResponse response = new DiagramShareMapper("http://localhost:5173").toResponse(share);

        assertEquals(expected, response.url());
        assertTrue(response.url().contains("/editor/"));
        assertTrue(response.url().contains(DIAGRAM_ID.toString()));
        assertTrue(response.url().contains("#share=" + TOKEN));
        assertFalse(response.url().contains("?share="));
        assertFalse(response.url().contains("/api/v1/shared/"));
        assertEquals(TOKEN, response.token());
        assertEquals(ShareRole.VIEWER, response.role());
    }

    @Test
    void normalizesBaseUrlWithTrailingSlashes() {
        DiagramShare share = share(TOKEN);
        String expected = "http://localhost:5173/editor/" + DIAGRAM_ID + "#share=" + TOKEN;

        ShareResponse response = new DiagramShareMapper("http://localhost:5173///").toResponse(share);

        assertEquals(expected, response.url());
        assertFalse(response.url().contains("?share="));
    }

    @Test
    void encodesTokenFragmentValue() {
        DiagramShare share = share("token with space+slash/");

        ShareResponse response = new DiagramShareMapper("http://localhost:5173").toResponse(share);

        assertTrue(response.url().endsWith("#share=token+with+space%2Bslash%2F"));
        assertFalse(response.url().contains("?share="));
        assertFalse(response.url().contains("/api/v1/shared/"));
    }

    private DiagramShare share(String token) {
        Diagram diagram = new Diagram("Diagrama", DiagramType.GENERIC, null, "{}", 1);
        ReflectionTestUtils.setField(diagram, "id", DIAGRAM_ID);
        DiagramShare share = new DiagramShare(
                diagram, token, ShareRole.VIEWER, new User("Ana", "ana@example.com", "hash"), null);
        ReflectionTestUtils.setField(share, "id", UUID.randomUUID());
        return share;
    }
}
