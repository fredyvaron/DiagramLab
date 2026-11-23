package com.diagramlab.backend.config;

import java.util.Arrays;

import com.diagramlab.backend.module.realtime.security.DestinationAuthorizationInterceptor;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private static final String[] DEFAULT_ORIGINS = {
            "http://localhost:5173", "http://localhost:4173"
    };
    private static final int HEARTBEAT_MILLIS = 10_000;
    private static final int MAX_BROKER_MESSAGE_BYTES = 2 * 1024 * 1024 + 64 * 1024;

    private final DestinationAuthorizationInterceptor authorizationInterceptor;
    private final TaskScheduler messageBrokerTaskScheduler;
    private final String allowedOrigins;

    public WebSocketConfig(
            DestinationAuthorizationInterceptor authorizationInterceptor,
            @Qualifier("messageBrokerTaskScheduler") TaskScheduler messageBrokerTaskScheduler,
            @Value("${diagramlab.cors.allowed-origins:http://localhost:5173,http://localhost:4173}")
            String allowedOrigins) {
        this.authorizationInterceptor = authorizationInterceptor;
        this.messageBrokerTaskScheduler = messageBrokerTaskScheduler;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns(originPatterns());
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue")
                .setTaskScheduler(messageBrokerTaskScheduler)
                .setHeartbeatValue(new long[]{HEARTBEAT_MILLIS, HEARTBEAT_MILLIS});
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(authorizationInterceptor);
    }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration registry) {
        registry.setMessageSizeLimit(MAX_BROKER_MESSAGE_BYTES);
    }

    /**
     * The HTTP handshake is public because share links may not have an HTTP session.
     * STOMP CONNECT, SUBSCRIBE and SEND are authorized by {@link DestinationAuthorizationInterceptor}.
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

    private String[] originPatterns() {
        String[] patterns = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
        return patterns.length == 0 ? DEFAULT_ORIGINS : patterns;
    }
}
