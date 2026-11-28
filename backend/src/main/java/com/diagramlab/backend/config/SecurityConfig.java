package com.diagramlab.backend.config;

import com.diagramlab.backend.module.observability.RequestObservationFilter;
import com.diagramlab.backend.module.share.security.SharedRateLimitFilter;
import com.diagramlab.backend.module.user.repository.UserRepository;
import com.diagramlab.backend.security.ProblemDetailAccessDeniedHandler;
import com.diagramlab.backend.security.ProblemDetailAuthenticationEntryPoint;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import tools.jackson.databind.ObjectMapper;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService userDetailsService(UserRepository userRepository) {
        return email -> userRepository.findByEmail(email)
                .map(user -> org.springframework.security.core.userdetails.User
                        .withUsername(user.getEmail())
                        .password(user.getPassword())
                        .roles("USER")
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException("Usuario no encontrado: " + email));
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    SessionAuthenticationStrategy loginSessionAuthenticationStrategy() {
        ChangeSessionIdAuthenticationStrategy strategy = new ChangeSessionIdAuthenticationStrategy();
        strategy.setAlwaysCreateSession(true);
        return strategy;
    }

    @Bean
    CsrfTokenRepository csrfTokenRepository(
            @Value("${diagramlab.session.secure:false}") boolean sessionSecure,
            @Value("${diagramlab.session.same-site:Strict}") String sessionSameSite) {
        CookieCsrfTokenRepository repository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        repository.setCookieName("XSRF-TOKEN");
        repository.setHeaderName("X-XSRF-TOKEN");
        repository.setCookieCustomizer(cookie -> cookie
                .path("/")
                .secure(sessionSecure)
                .sameSite(sessionSameSite));
        return repository;
    }

    @Bean
    SharedRateLimitFilter sharedRateLimitFilter(
            ObjectMapper objectMapper,
            @Value("${diagramlab.share.rate-limit.max-requests:60}") int maxRequests,
            @Value("${diagramlab.share.rate-limit.window-seconds:60}") long windowSeconds) {
        return new SharedRateLimitFilter(objectMapper, maxRequests, windowSeconds);
    }

    @Bean
    FilterRegistrationBean<SharedRateLimitFilter> sharedRateLimitFilterRegistration(
            SharedRateLimitFilter sharedRateLimitFilter) {
        FilterRegistrationBean<SharedRateLimitFilter> registration =
                new FilterRegistrationBean<>(sharedRateLimitFilter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    RequestObservationFilter requestObservationFilter(MeterRegistry meterRegistry) {
        return new RequestObservationFilter(meterRegistry);
    }

    @Bean
    FilterRegistrationBean<RequestObservationFilter> requestObservationFilterRegistration(
            RequestObservationFilter requestObservationFilter) {
        FilterRegistrationBean<RequestObservationFilter> registration =
                new FilterRegistrationBean<>(requestObservationFilter);
        registration.setEnabled(false);
        return registration;
    }

    /**
     * El handshake HTTP de /ws es público porque los enlaces compartidos pueden no tener sesión.
     * STOMP CONNECT, SUBSCRIBE y SEND se autorizan en DestinationAuthorizationInterceptor.
     */
    @Bean
    @Order(1)
    SecurityFilterChain webSocketSecurityFilterChain(HttpSecurity http) throws Exception {
        http
                .securityMatcher("/ws", "/ws/**")
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .authorizeHttpRequests(registry -> registry.anyRequest().permitAll())
                .httpBasic(Customizer.withDefaults());

        return http.build();
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
                                            CsrfTokenRepository csrfTokenRepository,
                                            SecurityContextRepository securityContextRepository,
                                            ProblemDetailAuthenticationEntryPoint authenticationEntryPoint,
                                            ProblemDetailAccessDeniedHandler accessDeniedHandler,
                                            SharedRateLimitFilter sharedRateLimitFilter,
                                            RequestObservationFilter requestObservationFilter) throws Exception {
        http
                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfTokenRepository)
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers(SecurityConfig::shouldIgnoreCsrf))
                .cors(Customizer.withDefaults())
                .headers(headers -> headers.referrerPolicy(
                        policy -> policy.policy(ReferrerPolicy.NO_REFERRER)))
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .securityContext(context -> context
                        .securityContextRepository(securityContextRepository))
                .authorizeHttpRequests(registry -> registry
                        .requestMatchers(HttpMethod.POST, "/api/v1/users").permitAll()
                        .requestMatchers("/api/v1/auth/**", "/api/v1/shared/**").permitAll()
                        .requestMatchers(
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/actuator/health/**"
                        ).permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(authenticationEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .httpBasic(basic -> basic.authenticationEntryPoint(authenticationEntryPoint))
                .addFilterBefore(requestObservationFilter, AnonymousAuthenticationFilter.class)
                .addFilterBefore(sharedRateLimitFilter, AnonymousAuthenticationFilter.class);

        return http.build();
    }

    /**
     * Los métodos seguros no necesitan token CSRF. Tampoco lo necesitan el registro ni el inicio
     * de sesión: todavía no hay una sesión de la que abusar y la cookie se emite con SameSite=Strict.
     * Las peticiones con HTTP Basic tampoco: el navegador no puede adjuntar automáticamente la
     * cabecera Authorization, de modo que no son vulnerables a CSRF y se conserva la compatibilidad
     * con curl y pruebas.
     */
    private static boolean shouldIgnoreCsrf(HttpServletRequest request) {
        String method = request.getMethod();
        if (HttpMethod.GET.matches(method)
                || HttpMethod.HEAD.matches(method)
                || HttpMethod.OPTIONS.matches(method)
                || HttpMethod.TRACE.matches(method)) {
            return true;
        }
        String path = request.getRequestURI();
        if ("/api/v1/auth/login".equals(path) || "/api/v1/users".equals(path)) {
            return true;
        }
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        return authorization != null && authorization.regionMatches(true, 0, "Basic ", 0, 6);
    }
}
