package com.diagramlab.backend.module.realtime.service;

import java.util.Locale;
import java.util.UUID;

import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class ShareTokenValidator {

    private static final String HAS_VALID_SHARE_SQL = """
            SELECT COUNT(*) FROM diagram_shares
            WHERE token = ?
              AND diagram_id = ?
              AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
            """;

    private final JdbcTemplate jdbcTemplate;

    public ShareTokenValidator(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public boolean isValid(UUID diagramId, String token) {
        try {
            Integer matches = jdbcTemplate.queryForObject(HAS_VALID_SHARE_SQL, Integer.class, token, diagramId);
            return matches != null && matches > 0;
        } catch (BadSqlGrammarException exception) {
            if (isMissingTable(exception)) {
                throw new IllegalStateException(
                        "La tabla 'diagram_shares' no existe; aplica la migración de enlaces compartidos antes de usar tokens de acceso.",
                        exception);
            }
            throw exception;
        }
    }

    private boolean isMissingTable(Throwable exception) {
        Throwable current = exception;
        while (current != null) {
            String message = current.getMessage();
            if (message != null) {
                String normalized = message.toLowerCase(Locale.ROOT);
                boolean missingRelation = normalized.contains("relation")
                        && (normalized.contains("does not exist") || normalized.contains("doesn't exist"));
                boolean missingTable = normalized.contains("table")
                        && (normalized.contains("does not exist") || normalized.contains("doesn't exist"));
                if (missingRelation || missingTable || normalized.contains("undefined table")) {
                    return true;
                }
            }
            current = current.getCause();
        }
        return false;
    }
}
