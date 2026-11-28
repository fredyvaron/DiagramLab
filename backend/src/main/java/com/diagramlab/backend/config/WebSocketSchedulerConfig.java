package com.diagramlab.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

/**
 * Scheduler independiente para los heartbeats del broker STOMP.
 *
 * <p>No se inyecta el bean {@code messageBrokerTaskScheduler} de Spring: ese bean lo crea
 * {@code DelegatingWebSocketMessageBrokerConfiguration}, que a su vez necesita todos los
 * {@link org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer},
 * incluido {@link WebSocketConfig}. Definirlo aquí rompe ese ciclo y permite mantener
 * los heartbeats configurados.</p>
 */
@Configuration
public class WebSocketSchedulerConfig {

    @Bean
    ThreadPoolTaskScheduler diagramLabHeartbeatScheduler() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setPoolSize(1);
        scheduler.setThreadNamePrefix("diagramlab-heartbeat-");
        scheduler.setDaemon(true);
        return scheduler;
    }
}
