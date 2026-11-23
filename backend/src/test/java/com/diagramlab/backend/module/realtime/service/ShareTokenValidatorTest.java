package com.diagramlab.backend.module.realtime.service;

import java.sql.SQLException;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ShareTokenValidatorTest {

    private static final UUID DIAGRAM_ID = UUID.fromString("7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40");

    @Mock
    private JdbcTemplate jdbcTemplate;

    private ShareTokenValidator validator;

    @BeforeEach
    void setUp() {
        validator = new ShareTokenValidator(jdbcTemplate);
    }

    @Test
    void acceptsActiveShare() {
        when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class), eq("token"), eq(DIAGRAM_ID))).thenReturn(1);

        assertTrue(validator.isValid(DIAGRAM_ID, "token"));
    }

    @Test
    void rejectsUnknownShare() {
        when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class), eq("token"), eq(DIAGRAM_ID))).thenReturn(0);

        assertFalse(validator.isValid(DIAGRAM_ID, "token"));
    }

    @Test
    void explainsMissingShareTable() {
        SQLException sqlException = new SQLException(
                "ERROR: relation \"diagram_shares\" does not exist", "42P01");
        when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class), eq("token"), eq(DIAGRAM_ID)))
                .thenThrow(new BadSqlGrammarException("validar token", "SELECT ...", sqlException));

        IllegalStateException exception =
                assertThrows(IllegalStateException.class, () -> validator.isValid(DIAGRAM_ID, "token"));

        assertTrue(exception.getMessage().contains("diagram_shares"));
        assertTrue(exception.getMessage().contains("no existe"));
    }
}
