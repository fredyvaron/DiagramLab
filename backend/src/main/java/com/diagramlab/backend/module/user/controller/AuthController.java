package com.diagramlab.backend.module.user.controller;

import com.diagramlab.backend.exception.UnauthorizedException;
import com.diagramlab.backend.module.user.dto.AuthResponse;
import com.diagramlab.backend.module.user.dto.CsrfTokenResponse;
import com.diagramlab.backend.module.user.dto.LoginRequest;
import com.diagramlab.backend.module.user.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Auth", description = "Inicio de sesión, sesión actual y token CSRF")
public class AuthController {

    private static final String CSRF_COOKIE_NAME = "XSRF-TOKEN";

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    @Operation(summary = "Iniciar sesión", description = "Crea una sesión HTTP con cookie HttpOnly y devuelve el usuario autenticado.")
    public AuthResponse login(@Valid @RequestBody LoginRequest request,
                              HttpServletRequest httpRequest,
                              HttpServletResponse httpResponse) {
        return authService.login(request, httpRequest, httpResponse);
    }

    @GetMapping("/me")
    @Operation(summary = "Usuario actual", description = "Devuelve el usuario de la sesión activa o de HTTP Basic.")
    public AuthResponse me() {
        return authService.currentUser(requireAuthenticatedEmail());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Cerrar sesión", description = "Invalida la sesión HTTP activa.")
    public void logout(HttpServletRequest httpRequest) {
        requireAuthenticatedEmail();
        authService.logout(httpRequest);
    }

    @GetMapping("/csrf")
    @Operation(summary = "Token CSRF", description = "Devuelve el token CSRF publicado también en la cookie XSRF-TOKEN.")
    public CsrfTokenResponse csrf(CsrfToken csrfToken) {
        return new CsrfTokenResponse(csrfToken.getToken(), csrfToken.getHeaderName(), CSRF_COOKIE_NAME);
    }

    private String requireAuthenticatedEmail() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || authentication.getPrincipal() == null
                || "anonymousUser".equals(authentication.getPrincipal())) {
            throw new UnauthorizedException();
        }
        return authentication.getName();
    }
}
