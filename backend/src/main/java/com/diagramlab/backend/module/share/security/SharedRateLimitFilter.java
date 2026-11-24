package com.diagramlab.backend.module.share.security;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.concurrent.ConcurrentHashMap;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

/**
 * Limits requests to public shared-link endpoints per client IP using a simple sliding window.
 */
public class SharedRateLimitFilter extends OncePerRequestFilter {

    private static final String SHARED_PATH_PREFIX = "/api/v1/shared/";
    private static final String FORWARDED_FOR_HEADER = "X-Forwarded-For";
    private static final int MAX_TRACKED_CLIENTS = 10_000;
    private static final String TITLE = "Demasiadas peticiones";
    private static final String DETAIL =
            "Demasiadas peticiones en este enlace compartido. Inténtalo de nuevo en unos segundos.";

    private final ObjectMapper objectMapper;
    private final int maxRequests;
    private final long windowMillis;
    private final ConcurrentHashMap<String, ArrayDeque<Long>> requestsByClient = new ConcurrentHashMap<>();

    public SharedRateLimitFilter(ObjectMapper objectMapper, int maxRequests, long windowSeconds) {
        if (maxRequests <= 0 || windowSeconds <= 0) {
            throw new IllegalArgumentException("El límite de peticiones y la ventana deben ser positivos.");
        }
        this.objectMapper = objectMapper;
        this.maxRequests = maxRequests;
        this.windowMillis = windowSeconds * 1000L;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith(SHARED_PATH_PREFIX);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        long now = System.currentTimeMillis();
        long cutoff = now - windowMillis;
        ArrayDeque<Long> timestamps = requestsByClient.computeIfAbsent(clientIp(request), key -> new ArrayDeque<>());
        int retryAfterSeconds = 0;

        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst() <= cutoff) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequests) {
                long remainingMillis = timestamps.peekFirst() + windowMillis - now;
                retryAfterSeconds = (int) Math.max(1L, (remainingMillis + 999L) / 1000L);
            } else {
                timestamps.addLast(now);
            }
        }
        pruneExpiredClients(cutoff);

        if (retryAfterSeconds > 0) {
            writeTooManyRequests(request, response, retryAfterSeconds);
            return;
        }
        filterChain.doFilter(request, response);
    }

    private String clientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader(FORWARDED_FOR_HEADER);
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            // X-Forwarded-For is client-controlled unless a trusted proxy overwrites it; not a security guarantee.
            int comma = forwardedFor.indexOf(',');
            String firstValue = (comma < 0 ? forwardedFor : forwardedFor.substring(0, comma)).trim();
            if (!firstValue.isEmpty()) {
                return firstValue;
            }
        }
        String remoteAddress = request.getRemoteAddr();
        return remoteAddress == null || remoteAddress.isBlank() ? "unknown" : remoteAddress.trim();
    }

    private void pruneExpiredClients(long cutoff) {
        if (requestsByClient.size() <= MAX_TRACKED_CLIENTS) {
            return;
        }
        requestsByClient.entrySet().removeIf(entry -> {
            ArrayDeque<Long> timestamps = entry.getValue();
            synchronized (timestamps) {
                while (!timestamps.isEmpty() && timestamps.peekFirst() <= cutoff) {
                    timestamps.pollFirst();
                }
                return timestamps.isEmpty();
            }
        });
    }

    private void writeTooManyRequests(HttpServletRequest request,
                                       HttpServletResponse response,
                                       int retryAfterSeconds) throws IOException {
        if (response.isCommitted()) {
            return;
        }
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, DETAIL);
        problem.setType(URI.create("about:blank"));
        problem.setTitle(TITLE);
        problem.setProperty("path", request.getRequestURI());

        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        response.setIntHeader(HttpHeaders.RETRY_AFTER, retryAfterSeconds);
        objectMapper.writeValue(response.getWriter(), problem);
    }
}
