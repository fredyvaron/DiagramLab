package com.diagramlab.backend.module.share.mapper;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

import com.diagramlab.backend.module.share.dto.ShareResponse;
import com.diagramlab.backend.module.share.entity.DiagramShare;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class DiagramShareMapper {

    private static final String DEFAULT_BASE_URL = "http://localhost:5173";
    private static final String EDITOR_PATH = "/editor/";
    private static final String SHARE_QUERY_PARAMETER = "?share=";

    private final String baseUrl;

    public DiagramShareMapper(
            @Value("${diagramlab.share.base-url:http://localhost:5173}") String baseUrl) {
        this.baseUrl = normalizeBaseUrl(baseUrl);
    }

    public ShareResponse toResponse(DiagramShare share) {
        String diagramId = encode(String.valueOf(share.getDiagram().getId()));
        String token = encode(share.getToken());
        String url = baseUrl + EDITOR_PATH + diagramId + SHARE_QUERY_PARAMETER + token;
        return new ShareResponse(
                share.getId(),
                share.getToken(),
                share.getRole(),
                url,
                share.getExpiresAt()
        );
    }

    private static String normalizeBaseUrl(String value) {
        if (value == null || value.isBlank()) {
            return DEFAULT_BASE_URL;
        }
        String normalized = value.trim();
        while (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return normalized.isEmpty() ? DEFAULT_BASE_URL : normalized;
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
