package com.diagramlab.backend.module.comment.service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.exception.ForbiddenException;
import com.diagramlab.backend.module.comment.dto.DiagramCommentRequest;
import com.diagramlab.backend.module.comment.dto.DiagramCommentResponse;
import com.diagramlab.backend.module.comment.entity.DiagramComment;
import com.diagramlab.backend.module.comment.exception.CommentNotFoundException;
import com.diagramlab.backend.module.comment.mapper.DiagramCommentMapper;
import com.diagramlab.backend.module.comment.repository.DiagramCommentRepository;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.project.entity.Project;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.security.AuthenticatedUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DiagramCommentServiceTest {

    @Mock
    private DiagramCommentRepository commentRepository;

    @Mock
    private DiagramCommentMapper commentMapper;

    @Mock
    private DiagramService diagramService;

    @Mock
    private AuthenticatedUser authenticatedUser;

    @InjectMocks
    private DiagramCommentService commentService;

    @Test
    void createUsesAuthenticatedUserAsAuthor() {
        User owner = user("Propietario", "owner@example.com");
        Diagram diagram = diagram(owner);
        User author = user("Ana", "ana@example.com");
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(authenticatedUser.currentUser()).thenReturn(author);
        DiagramCommentResponse expected = response();
        when(commentRepository.save(any(DiagramComment.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(commentMapper.toResponse(any(DiagramComment.class))).thenReturn(expected);

        DiagramCommentResponse response = commentService.create(
                diagram.getId(), new DiagramCommentRequest("  Revisar nodos  "));

        assertEquals(expected, response);
        ArgumentCaptor<DiagramComment> captor = ArgumentCaptor.forClass(DiagramComment.class);
        verify(commentRepository).save(captor.capture());
        assertEquals(author, captor.getValue().getAuthor());
        assertEquals("Revisar nodos", captor.getValue().getBody());
        assertEquals(diagram, captor.getValue().getDiagram());
    }

    @Test
    void createForSharedDiagramUsesShareCreatorAsAuthorWithoutOwnershipCheck() {
        User owner = user("Propietario", "owner@example.com");
        Diagram diagram = diagram(owner);
        when(diagramService.findDiagram(diagram.getId())).thenReturn(diagram);
        when(commentRepository.save(any(DiagramComment.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(commentMapper.toResponse(any(DiagramComment.class))).thenReturn(response());

        commentService.createForSharedDiagram(diagram.getId(), owner, "Comentario público");

        ArgumentCaptor<DiagramComment> captor = ArgumentCaptor.forClass(DiagramComment.class);
        verify(commentRepository).save(captor.capture());
        assertEquals(owner, captor.getValue().getAuthor());
        verify(diagramService, never()).findOwnedDiagram(any());
    }

    @Test
    void listChecksOwnershipAndMapsAuthorInformation() {
        User owner = user("Propietario", "owner@example.com");
        Diagram diagram = diagram(owner);
        DiagramComment comment = comment(diagram, owner);
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        DiagramCommentResponse expected = response();
        when(commentRepository.findByDiagramIdOrderByCreatedAtDesc(diagram.getId())).thenReturn(List.of(comment));
        when(commentMapper.toResponse(comment)).thenReturn(expected);

        List<DiagramCommentResponse> result = commentService.list(diagram.getId());

        assertEquals(List.of(expected), result);
        verify(diagramService).findOwnedDiagram(diagram.getId());
    }

    @Test
    void resolveMarksCommentAsResolved() {
        User owner = user("Propietario", "owner@example.com");
        Diagram diagram = diagram(owner);
        DiagramComment comment = comment(diagram, owner);
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(commentRepository.findByIdAndDiagramId(comment.getId(), diagram.getId()))
                .thenReturn(Optional.of(comment));
        when(commentRepository.save(comment)).thenReturn(comment);
        when(commentMapper.toResponse(comment)).thenReturn(response());

        commentService.resolve(diagram.getId(), comment.getId());

        assertTrue(comment.isResolved());
        verify(commentRepository).save(comment);
    }

    @Test
    void deleteAllowsCommentAuthor() {
        User owner = user("Propietario", "owner@example.com");
        User author = user("Ana", "ana@example.com");
        Diagram diagram = diagram(owner);
        DiagramComment comment = comment(diagram, author);
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(commentRepository.findByIdAndDiagramId(comment.getId(), diagram.getId()))
                .thenReturn(Optional.of(comment));
        when(authenticatedUser.currentUser()).thenReturn(author);

        commentService.delete(diagram.getId(), comment.getId());

        verify(commentRepository).delete(comment);
    }

    @Test
    void deleteAllowsDiagramOwner() {
        User owner = user("Propietario", "owner@example.com");
        Diagram diagram = diagram(owner);
        DiagramComment comment = comment(diagram, user("Ana", "ana@example.com"));
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(commentRepository.findByIdAndDiagramId(comment.getId(), diagram.getId()))
                .thenReturn(Optional.of(comment));
        when(authenticatedUser.currentUser()).thenReturn(owner);

        commentService.delete(diagram.getId(), comment.getId());

        verify(commentRepository).delete(comment);
    }

    @Test
    void deleteRejectsUnrelatedUser() {
        User owner = user("Propietario", "owner@example.com");
        Diagram diagram = diagram(owner);
        DiagramComment comment = comment(diagram, user("Ana", "ana@example.com"));
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(commentRepository.findByIdAndDiagramId(comment.getId(), diagram.getId()))
                .thenReturn(Optional.of(comment));
        when(authenticatedUser.currentUser()).thenReturn(user("Otro", "otro@example.com"));

        assertThrows(ForbiddenException.class, () -> commentService.delete(diagram.getId(), comment.getId()));

        verify(commentRepository, never()).delete(any());
    }

    @Test
    void resolveRejectsMissingComment() {
        User owner = user("Propietario", "owner@example.com");
        Diagram diagram = diagram(owner);
        UUID commentId = UUID.randomUUID();
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        when(commentRepository.findByIdAndDiagramId(commentId, diagram.getId())).thenReturn(Optional.empty());

        assertThrows(CommentNotFoundException.class, () -> commentService.resolve(diagram.getId(), commentId));
    }

    private User user(String name, String email) {
        User user = new User(name, email, "hash");
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        return user;
    }

    private Project project(User owner) {
        Project project = new Project("Proyecto A", "Descripción", owner);
        ReflectionTestUtils.setField(project, "id", UUID.randomUUID());
        return project;
    }

    private Diagram diagram(User owner) {
        Diagram diagram = new Diagram("Arquitectura", DiagramType.GENERIC,
                project(owner), "{\"nodes\":[],\"edges\":[]}", 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        return diagram;
    }

    private DiagramComment comment(Diagram diagram, User author) {
        DiagramComment comment = new DiagramComment(diagram, author, "Comentario");
        ReflectionTestUtils.setField(comment, "id", UUID.randomUUID());
        return comment;
    }

    private DiagramCommentResponse response() {
        return new DiagramCommentResponse(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                "Ana", "ana@example.com", "Comentario", false, null);
    }
}
