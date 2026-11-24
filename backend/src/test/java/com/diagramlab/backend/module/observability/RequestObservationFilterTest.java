package com.diagramlab.backend.module.observability;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Timer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RequestObservationFilterTest {

    private static final String REQUEST_ID_HEADER = "X-Request-ID";

    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
    private final RequestObservationFilter filter = new RequestObservationFilter(registry);

    @Test
    void generatesRequestIdHeaderWhenAbsent() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(new MockHttpServletRequest("GET", "/api/v1/projects"), response, new MockFilterChain());

        String requestId = response.getHeader(REQUEST_ID_HEADER);
        assertNotNull(requestId);
        assertTrue(requestId.matches("[A-Za-z0-9_-]{1,64}"));
    }

    @Test
    void reusesValidRequestIdHeader() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/projects");
        request.addHeader(REQUEST_ID_HEADER, "cliente-123");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, new MockFilterChain());

        assertEquals("cliente-123", response.getHeader(REQUEST_ID_HEADER));
        assertNotNull(registry.find("diagramlab.http.requests")
                .tag("path", "/api/v1/projects").counter());
    }

    @Test
    void replacesInvalidRequestIdHeaderWithGeneratedOne() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/projects");
        request.addHeader(REQUEST_ID_HEADER, "correo@example.com?token=secreto");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, new MockFilterChain());

        String requestId = response.getHeader(REQUEST_ID_HEADER);
        assertNotNull(requestId);
        assertFalse(requestId.contains("@"));
        assertTrue(requestId.matches("[A-Za-z0-9_-]{1,64}"));
    }

    @Test
    void metersUseSanitizedPathInsteadOfShareToken() throws Exception {
        String token = "YmFzZTY0dXJsVG9rZW4xMjM0NTY3ODkw";
        String sanitizedPath = "/api/v1/shared/{token}/diagram";
        MockHttpServletRequest request =
                new MockHttpServletRequest("GET", "/api/v1/shared/" + token + "/diagram");

        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());

        Counter counter = registry.find("diagramlab.http.requests").tag("path", sanitizedPath).counter();
        Timer timer = registry.find("diagramlab.http.duration").tag("path", sanitizedPath).timer();
        assertNotNull(counter);
        assertNotNull(timer);
        assertEquals(1.0, counter.count());
        assertEquals(1L, timer.count());
        assertFalse(registry.getMeters().stream()
                .map(meter -> meter.getId().getTag("path"))
                .anyMatch(path -> path != null && path.contains(token)));
    }

    @Test
    void actuatorHealthDoesNotProduceMetricsOrRequestId() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(new MockHttpServletRequest("GET", "/actuator/health"), response, chain);

        assertNotNull(chain.getRequest());
        assertFalse(response.containsHeader(REQUEST_ID_HEADER));
        assertTrue(registry.find("diagramlab.http.requests").meters().isEmpty());
        assertTrue(registry.find("diagramlab.http.duration").meters().isEmpty());
    }

    @Test
    void forbiddenStatusIsCountedWithFourXxOutcome() throws Exception {
        FilterChain chain = (request, response) -> ((HttpServletResponse) response).setStatus(403);

        filter.doFilter(new MockHttpServletRequest("GET", "/api/v1/projects"),
                new MockHttpServletResponse(), chain);

        Counter counter = registry.find("diagramlab.http.requests")
                .tag("outcome", "4xx")
                .tag("status", "403")
                .counter();
        Timer timer = registry.find("diagramlab.http.duration")
                .tag("outcome", "4xx")
                .tag("status", "403")
                .timer();
        assertNotNull(counter);
        assertNotNull(timer);
        assertEquals(1.0, counter.count());
        assertNull(registry.find("diagramlab.http.requests").tag("outcome", "5xx").counter());
    }
}
