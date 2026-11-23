package com.diagramlab.backend.module.realtime.service;

import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.share.entity.ShareRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;

@ExtendWith(MockitoExtension.class)
class ShareTokenValidatorTest {

    private static final UUID DIAGRAM_ID = UUID.fromString("7b2f8e9c-1e2a-4c3d-8f4a-9b0c1d2e3f40");
    private static final String TOKEN = "token";

    @Mock
    private JdbcTemplate jdbcTemplate;

    private ShareTokenValidator validator;

    @BeforeEach
    void setUp() {
        validator = new ShareTokenValidator(jdbcTemplate);
    }

    @Test
    void acceptsActiveShare() {
        stubRoles(List.of(ShareRole.EDITOR));

        assertTrue(validator.isValid(DIAGRAM_ID, TOKEN));
    }

    @Test
    void findRoleReturnsStoredRole() {
        stubRoles(List.of(ShareRole.COMMENTER));

        assertEquals(Optional.of(ShareRole.COMMENTER), validator.findRole(DIAGRAM_ID, TOKEN));
    }

    @Test
    void findRoleReturnsEmptyForUnknownShare() {
        stubRoles(List.of());

        assertEquals(Optional.empty(), validator.findRole(DIAGRAM_ID, TOKEN));
        assertFalse(validator.isValid(DIAGRAM_ID, TOKEN));
    }

    @Test
    void findRoleReturnsEmptyForExpiredShare() {
        stubRoles(List.of());

        assertEquals(Optional.empty(), validator.findRole(DIAGRAM_ID, TOKEN));
    }

    @Test
    void explainsMissingShareTable() {
        SQLException sqlException = new SQLException(
                "ERROR: relation \"diagram_shares\" does not exist", "42P01");
        doThrow(new BadSqlGrammarException("validar token", "SELECT ...", sqlException))
                .when(jdbcTemplate).query(
                        anyString(), any(RowMapper.class), eq(TOKEN), eq(DIAGRAM_ID));

        IllegalStateException exception =
                assertThrows(IllegalStateException.class, () -> validator.findRole(DIAGRAM_ID, TOKEN));

        assertTrue(exception.getMessage().contains("diagram_shares"));
        assertTrue(exception.getMessage().contains("no existe"));
    }

    private void stubRoles(List<ShareRole> roles) {
        doReturn(roles).when(jdbcTemplate).query(
                anyString(), any(RowMapper.class), eq(TOKEN), eq(DIAGRAM_ID));
    }
}
