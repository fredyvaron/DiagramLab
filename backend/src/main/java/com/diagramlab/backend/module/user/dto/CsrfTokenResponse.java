package com.diagramlab.backend.module.user.dto;

public record CsrfTokenResponse(String token, String headerName, String cookieName) {
}
