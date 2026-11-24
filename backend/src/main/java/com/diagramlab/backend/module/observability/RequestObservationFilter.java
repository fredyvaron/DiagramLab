package com.diagramlab.backend.module.observability;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Tag;
import io.micrometer.core.instrument.Timer;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Adds a safe request identifier and records duration/count metrics with sanitized path tags.
 */
public class RequestObservationFilter extends OncePerRequestFilter {

    private static final Logger LOGGER = LoggerFactory.getLogger(RequestObservationFilter.class);
    private static final String REQUEST_ID_HEADER = "X-Request-ID";
    private static final Pattern VALID_REQUEST_ID = Pattern.compile("[A-Za-z0-9_-]{1,64}");
    private static final String COUNTER_NAME = "diagramlab.http.requests";
    private static final String TIMER_NAME = "diagramlab.http.duration";

    private final MeterRegistry meterRegistry;

    public RequestObservationFilter(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri != null && (uri.startsWith("/actuator/") || uri.startsWith("/ws"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String requestId = resolveRequestId(request.getHeader(REQUEST_ID_HEADER));
        response.setHeader(REQUEST_ID_HEADER, requestId);

        String method = request.getMethod();
        String path = SanitizedPath.sanitize(request.getRequestURI());
        long start = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long elapsedNanos = System.nanoTime() - start;
            int status = response.getStatus();
            String outcome = outcomeFor(status);
            List<Tag> tags = List.of(
                    Tag.of("method", method == null ? "UNKNOWN" : method),
                    Tag.of("status", String.valueOf(status)),
                    Tag.of("path", path),
                    Tag.of("outcome", outcome));

            Counter.builder(COUNTER_NAME).tags(tags).register(meterRegistry).increment();
            Timer.builder(TIMER_NAME).tags(tags).register(meterRegistry)
                    .record(elapsedNanos, TimeUnit.NANOSECONDS);

            LOGGER.info("request completed requestId={} method={} path={} status={} durationMs={}",
                    requestId, method, path, status, TimeUnit.NANOSECONDS.toMillis(elapsedNanos));
        }
    }

    private String resolveRequestId(String suppliedId) {
        if (suppliedId != null && VALID_REQUEST_ID.matcher(suppliedId).matches()) {
            return suppliedId;
        }
        return UUID.randomUUID().toString();
    }

    private String outcomeFor(int status) {
        if (status >= 500 && status <= 599) {
            return "5xx";
        }
        if (status >= 400 && status <= 499) {
            return "4xx";
        }
        if (status >= 300 && status <= 399) {
            return "3xx";
        }
        if (status >= 200 && status <= 299) {
            return "2xx";
        }
        return "1xx";
    }
}
