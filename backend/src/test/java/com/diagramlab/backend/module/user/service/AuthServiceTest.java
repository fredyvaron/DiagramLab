package com.diagramlab.backend.module.user.service;

import java.util.Optional;

import com.diagramlab.backend.exception.UnauthorizedException;
import com.diagramlab.backend.module.user.dto.AuthResponse;
import com.diagramlab.backend.module.user.dto.LoginRequest;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.module.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private SecurityContextRepository securityContextRepository;

    @Mock
    private SessionAuthenticationStrategy loginSessionAuthenticationStrategy;

    @InjectMocks
    private AuthService authService;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void loginNormalizesEmailAndSavesAuthenticatedContext() throws Exception {
        User user = new User("Ana Pérez", "ana@example.com", "hashed-password");
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        when(userRepository.findByEmail("ana@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("password123", "hashed-password")).thenReturn(true);

        AuthResponse result = authService.login(
                new LoginRequest("  ANA@Example.COM ", "password123"), request, response);

        assertEquals("ana@example.com", result.email());
        assertEquals("Ana Pérez", result.name());

        ArgumentCaptor<Authentication> authenticationCaptor = ArgumentCaptor.forClass(Authentication.class);
        verify(loginSessionAuthenticationStrategy)
                .onAuthentication(authenticationCaptor.capture(), eq(request), eq(response));
        assertEquals("ana@example.com", authenticationCaptor.getValue().getName());

        ArgumentCaptor<SecurityContext> contextCaptor = ArgumentCaptor.forClass(SecurityContext.class);
        verify(securityContextRepository).saveContext(contextCaptor.capture(), eq(request), eq(response));
        assertNotNull(contextCaptor.getValue().getAuthentication());
        assertEquals("ana@example.com", SecurityContextHolder.getContext().getAuthentication().getName());
    }

    @Test
    void loginRejectsUnknownEmail() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        when(userRepository.findByEmail("unknown@example.com")).thenReturn(Optional.empty());

        assertThrows(BadCredentialsException.class, () -> authService.login(
                new LoginRequest("unknown@example.com", "password123"), request, response));

        verify(passwordEncoder, never()).matches(any(), any());
        verify(securityContextRepository, never()).saveContext(any(), any(), any());
    }

    @Test
    void loginRejectsWrongPassword() {
        User user = new User("Ana Pérez", "ana@example.com", "hashed-password");
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        when(userRepository.findByEmail("ana@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong-password", "hashed-password")).thenReturn(false);

        assertThrows(BadCredentialsException.class, () -> authService.login(
                new LoginRequest("ana@example.com", "wrong-password"), request, response));

        verify(loginSessionAuthenticationStrategy, never()).onAuthentication(any(), any(), any());
        verify(securityContextRepository, never()).saveContext(any(), any(), any());
    }

    @Test
    void currentUserReturnsAuthenticatedUserData() {
        User user = new User("Ana Pérez", "ana@example.com", "hashed-password");
        when(userRepository.findByEmail("ana@example.com")).thenReturn(Optional.of(user));

        AuthResponse result = authService.currentUser(" ANA@Example.com ");

        assertEquals(new AuthResponse("ana@example.com", "Ana Pérez"), result);
    }

    @Test
    void currentUserRejectsMissingEmail() {
        assertThrows(UnauthorizedException.class, () -> authService.currentUser(null));
        assertThrows(UnauthorizedException.class, () -> authService.currentUser("   "));
    }

    @Test
    void logoutInvalidatesSessionAndClearsContext() {
        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                        "ana@example.com", null, java.util.List.of()));
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.getSession();

        authService.logout(request);

        assertNull(request.getSession(false));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }
}
