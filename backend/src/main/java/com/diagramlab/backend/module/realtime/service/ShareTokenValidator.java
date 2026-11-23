package com.diagramlab.backend.module.realtime.service;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.share.entity.ShareRole;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

@Component
public class ShareTokenValidator {

    private static final String FIND_ROLE_SQL = """
            SELECT role FROM diagram_shares
            WHERE token = ?
              AND diagram_id = ?
              AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
            """;

    private static final RowMapper<ShareRole> ROLE_MAPPER =
            (resultSet, rowNumber) -> ShareRole.valueOf(resultSet.getString("role"));

    private final JdbcTemplate jdbcTemplate;

    public ShareTokenValidator(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Kept for callers that only need to know whether the share grants any access.
     */
    public boolean isValid(UUID diagramId, String token) {
        return findRole(diagramId, token).isPresent();
    }

    public Optional<ShareRole> findRole(UUID diagramId, String token) {
        try {
            List<ShareRole> roles = jdbcTemplate.query(FIND_ROLE_SQL, ROLE_MAPPER, token, diagramId);
            return roles.stream().findFirst();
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
