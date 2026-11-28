package com.diagramlab.backend.config;

import java.util.Arrays;

import com.diagramlab.backend.module.realtime.security.DestinationAuthorizationInterceptor;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.TaskScheduler;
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
    private final TaskScheduler heartbeatScheduler;
    private final String allowedOrigins;

    public WebSocketConfig(
            DestinationAuthorizationInterceptor authorizationInterceptor,
            @Qualifier("diagramLabHeartbeatScheduler") TaskScheduler heartbeatScheduler,
            @Value("${diagramlab.cors.allowed-origins:http://localhost:5173,http://localhost:4173}")
            String allowedOrigins) {
        this.authorizationInterceptor = authorizationInterceptor;
        this.heartbeatScheduler = heartbeatScheduler;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns(originPatterns());
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Usamos nuestro propio scheduler; inyectar el messageBrokerTaskScheduler de Spring
        // produce un ciclo entre este configurador y DelegatingWebSocketMessageBrokerConfiguration.
        registry.enableSimpleBroker("/topic", "/queue")
                .setTaskScheduler(heartbeatScheduler)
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

    private String[] originPatterns() {
        String[] patterns = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
        return patterns.length == 0 ? DEFAULT_ORIGINS : patterns;
    }
}
