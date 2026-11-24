package com.diagramlab.backend.module.observability;

import java.util.UUID;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class SanitizedPathTest {

    @Test
    void replacesUuidSegmentWithPlaceholder() {
        String id = UUID.randomUUID().toString();

        String sanitized = SanitizedPath.sanitize("/api/v1/diagrams/" + id + "/versions");

        assertEquals("/api/v1/diagrams/{id}/versions", sanitized);
        assertFalse(sanitized.contains(id));
    }

    @Test
    void replacesSharedTokenSegmentWithPlaceholder() {
        String token = "YmFzZTY0dXJsVG9rZW4xMjM0NTY3ODkw";

        String sanitized = SanitizedPath.sanitize("/api/v1/shared/" + token + "/diagram");

        assertEquals("/api/v1/shared/{token}/diagram", sanitized);
        assertFalse(sanitized.contains(token));
    }

    @Test
    void removesQueryAndFragmentBeforeSanitizing() {
        String secret = "juan.perez@example.com";

        String sanitized = SanitizedPath.sanitize("/api/v1/projects?email=" + secret + "#token=abc");

        assertEquals("/api/v1/projects", sanitized);
        assertFalse(sanitized.contains(secret));
        assertFalse(sanitized.contains("abc"));
    }

    @Test
    void preservesSimpleUri() {
        assertEquals("/api/v1/users", SanitizedPath.sanitize("/api/v1/users"));
    }

    @Test
    void returnsUnknownForNullAndBlankUris() {
        assertEquals("unknown", SanitizedPath.sanitize(null));
        assertEquals("unknown", SanitizedPath.sanitize(""));
        assertEquals("unknown", SanitizedPath.sanitize("   "));
    }

    @Test
    void replacesLongOpaqueSegmentWithPlaceholder() {
        String opaque = "Abc123Def456Ghi789Jkl012";

        String sanitized = SanitizedPath.sanitize("/api/v1/exports/" + opaque);

        assertEquals("/api/v1/exports/{opaque}", sanitized);
        assertFalse(sanitized.contains(opaque));
    }

    @Test
    void replacesEmailSegmentWithPlaceholder() {
        String email = "juan.perez@example.com";

        String sanitized = SanitizedPath.sanitize("/api/v1/users/" + email);

        assertEquals("/api/v1/users/{email}", sanitized);
        assertFalse(sanitized.contains(email));
    }
}
