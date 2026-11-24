package com.diagramlab.backend.module.share.security;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SharedRateLimitFilterTest {

    private static final String SHARED_URI = "/api/v1/shared/" + UUID.randomUUID() + "/diagram";
    private static final int MAX_REQUESTS = 7;

    private final SharedRateLimitFilter filter =
            new SharedRateLimitFilter(new ObjectMapper(), MAX_REQUESTS, 60);

    @Test
    void allowsConfiguredRequestsThenReturnsSpanishProblemDetail() throws Exception {
        for (int i = 0; i < MAX_REQUESTS; i++) {
            MockFilterChain chain = new MockFilterChain();
            filter.doFilter(request(SHARED_URI, "192.0.2.10"), new MockHttpServletResponse(), chain);
            assertNotNull(chain.getRequest(), "la petición " + (i + 1) + " debe llegar al controlador");
        }

        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request(SHARED_URI, "192.0.2.10"), response, chain);

        assertEquals(429, response.getStatus());
        assertNull(chain.getRequest(), "la petición excedida no debe reenviarse");
        assertTrue(response.getContentType().startsWith(MediaType.APPLICATION_PROBLEM_JSON_VALUE));
        assertEquals("no-store", response.getHeader(HttpHeaders.CACHE_CONTROL));
        int retryAfter = Integer.parseInt(response.getHeader(HttpHeaders.RETRY_AFTER));
        assertTrue(retryAfter > 0 && retryAfter <= 60);
        String body = response.getContentAsString();
        assertTrue(body.contains("Demasiadas peticiones"));
        assertTrue(body.contains(
                "Demasiadas peticiones en este enlace compartido. Inténtalo de nuevo en unos segundos."));
    }

    @Test
    void differentClientIpHasItsOwnIndependentWindow() throws Exception {
        for (int i = 0; i < MAX_REQUESTS; i++) {
            filter.doFilter(request(SHARED_URI, "192.0.2.20"), new MockHttpServletResponse(),
                    new MockFilterChain());
        }
        MockHttpServletResponse blocked = new MockHttpServletResponse();
        filter.doFilter(request(SHARED_URI, "192.0.2.20"), blocked, new MockFilterChain());
        assertEquals(429, blocked.getStatus());

        MockHttpServletResponse otherClient = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request(SHARED_URI, "192.0.2.21"), otherClient, chain);

        assertEquals(200, otherClient.getStatus());
        assertNotNull(chain.getRequest());
    }

    @Test
    void forwardedForUsesFirstAddressWithoutTrustingItAsSecurityGuarantee() throws Exception {
        for (int i = 0; i < MAX_REQUESTS; i++) {
            MockHttpServletRequest request = request(SHARED_URI, "10.0.0.1");
            request.addHeader("X-Forwarded-For", "198.51.100.7, 10.0.0.99");
            filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
        }
        MockHttpServletRequest request = request(SHARED_URI, "10.0.0.2");
        request.addHeader("X-Forwarded-For", "198.51.100.7, 10.0.0.100");

        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());

        assertEquals(429, response.getStatus());
    }

    @Test
    void nonSharedPathsAreNotLimited() throws Exception {
        for (int i = 0; i < MAX_REQUESTS * 2; i++) {
            MockHttpServletResponse response = new MockHttpServletResponse();
            MockFilterChain chain = new MockFilterChain();
            filter.doFilter(request("/api/v1/projects", "192.0.2.30"), response, chain);

            assertNotNull(chain.getRequest());
            assertFalse(response.containsHeader(HttpHeaders.RETRY_AFTER));
        }
    }

    private MockHttpServletRequest request(String uri, String remoteAddress) {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", uri);
        request.setRemoteAddr(remoteAddress);
        return request;
    }
}
