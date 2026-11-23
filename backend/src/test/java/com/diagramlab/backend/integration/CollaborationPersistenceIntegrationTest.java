package com.diagramlab.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.diagramlab.backend.exception.ForbiddenException;
import com.diagramlab.backend.module.comment.dto.DiagramCommentRequest;
import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.comment.service.DiagramCommentService;
import com.diagramlab.backend.module.diagram.dto.DiagramResponse;
import com.diagramlab.backend.module.diagram.dto.DiagramUpdateRequest;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.share.dto.ShareCreateRequest;
import com.diagramlab.backend.module.share.dto.ShareResponse;
import com.diagramlab.backend.module.share.entity.DiagramShare;
import com.diagramlab.backend.module.share.entity.ShareRole;
import com.diagramlab.backend.module.share.exception.ExpiredShareException;
import com.diagramlab.backend.module.share.repository.DiagramShareRepository;
import com.diagramlab.backend.module.share.service.DiagramShareService;
import com.diagramlab.backend.module.user.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

@Transactional
class CollaborationPersistenceIntegrationTest extends PostgresIntegrationTestSupport {

    private static final String COMMENTS_EMAIL = "comments@diagramlab.test";
    private static final String EXPIRY_EMAIL = "expiry@diagramlab.test";
    private static final String COMMENT_BODY = "Revisar la capa de datos";

    @Autowired
    private DiagramCommentService commentService;

    @Autowired
    private DiagramShareService shareService;

    @Autowired
    private DiagramShareRepository shareRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    @WithMockUser(username = COMMENTS_EMAIL, roles = "USER")
    void commentAndCommenterShareArePersistedAndResolvedByToken() {
        User owner = persistUser(COMMENTS_EMAIL);
        Project project = persistProject(owner, "Colaboración");
        Diagram diagram = persistDiagram(project, frontendEnvelope("node-collaboration"));

        DiagramCommentResponse comment = commentService.create(
                diagram.getId(), new DiagramCommentRequest(COMMENT_BODY));

        assertThat(comment.body()).isEqualTo(COMMENT_BODY);
        assertThat(comment.authorId()).isEqualTo(owner.getId());
        assertThat(comment.diagramId()).isEqualTo(diagram.getId());

        ShareResponse share = shareService.create(diagram.getId(),
                new ShareCreateRequest(ShareRole.COMMENTER, Instant.now().plusSeconds(86_400)));

        assertThat(share.role()).isEqualTo(ShareRole.COMMENTER);
        assertThat(share.token()).isNotBlank();

        DiagramShare storedShare = shareRepository.findByToken(share.token()).orElseThrow();
        assertThat(storedShare.getRole()).isEqualTo(ShareRole.COMMENTER);
        assertThat(storedShare.getDiagram().getId()).isEqualTo(diagram.getId());

        DiagramResponse sharedDiagram = shareService.getSharedDiagram(share.token());
        assertThat(sharedDiagram.id()).isEqualTo(diagram.getId());

        List<DiagramCommentResponse> sharedComments = shareService.listSharedComments(share.token());
        assertThat(sharedComments).extracting(DiagramCommentResponse::body).contains(COMMENT_BODY);

        Long commentsInDatabase = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM diagram_comments WHERE diagram_id = ?", Long.class, diagram.getId());
        assertThat(commentsInDatabase).isEqualTo(1L);

        Long commenterSharesInDatabase = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM diagram_shares
                WHERE diagram_id = ? AND role = 'COMMENTER'
                """, Long.class, diagram.getId());
        assertThat(commenterSharesInDatabase).isEqualTo(1L);

        assertThatThrownBy(() -> shareService.updateSharedDiagram(share.token(), new DiagramUpdateRequest(
                "Cambio no permitido",
                DiagramType.SOFTWARE_ARCHITECTURE,
                frontendEnvelope("node-forbidden"),
                2,
                null))).isInstanceOf(ForbiddenException.class);
    }

    @Test
    @WithMockUser(username = EXPIRY_EMAIL, roles = "USER")
    void expiredShareIsRejectedWhenTheTokenIsResolved() {
        User owner = persistUser(EXPIRY_EMAIL);
        Project project = persistProject(owner, "Enlaces caducados");
        Diagram diagram = persistDiagram(project, frontendEnvelope("node-expired"));

        DiagramShare expiredShare = shareRepository.saveAndFlush(new DiagramShare(
                diagram,
                "expired-" + UUID.randomUUID(),
                ShareRole.VIEWER,
                owner,
                Instant.now().minusSeconds(60)));

        assertThatThrownBy(() -> shareService.getSharedDiagram(expiredShare.getToken()))
                .isInstanceOf(ExpiredShareException.class);
    }
}
