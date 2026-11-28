package com.diagramlab.backend.integration;

import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

/**
 * Verifica que el contexto completo arranca: las pruebas unitarias por capas no detectaron
 * el ciclo de beans entre WebSocketConfig y la infraestructura de mensajería de Spring.
 */
class ApplicationContextIntegrationTest extends PostgresIntegrationTestSupport {

    @Autowired
    private ApplicationContext applicationContext;

    @Test
    void contextLoadsWithWebSocketAndSecurityChains() {
        assertNotNull(applicationContext.getBean("webSocketConfig"));
        assertNotNull(applicationContext.getBean("webSocketSecurityFilterChain"));
        assertNotNull(applicationContext.getBean("securityFilterChain"));
    }
}
