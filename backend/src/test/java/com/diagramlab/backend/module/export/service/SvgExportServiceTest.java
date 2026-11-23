package com.diagramlab.backend.module.export.service;

import java.util.UUID;

import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.entity.DiagramType;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.export.entity.SvgBackground;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SvgExportServiceTest {

    private static final String CONTENT = """
            {
              "version": 1,
              "nodes": [
                {"id":"n1","position":{"x":100,"y":50},"style":{"width":"180px","height":64},"data":{"label":"Inicio"}},
                {"id":"n2","position":{"x":400,"y":200},"style":{"width":180,"height":64},"data":{"label":"Fin"}}
              ],
              "edges": [{"id":"e1","source":"n1","target":"n2"}],
              "viewport": {"x":0,"y":0,"zoom":1}
            }
            """;

    @Mock
    private DiagramService diagramService;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private SvgExportService svgExportService;

    @Test
    void svgContainsViewBoxCalculatedFromNodeBounds() {
        String svg = svgExportService.render(CONTENT, SvgBackground.TRANSPARENT);

        assertTrue(svg.startsWith("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"76 26 528 262\""));
        assertTrue(svg.contains("width=\"528\" height=\"262\""));
    }

    @Test
    void svgEscapesNodeLabels() {
        String content = """
                {"nodes":[{"id":"n1","position":{"x":0,"y":0},"data":{"label":"A & B <script>\\"x\\"</script>"}}],"edges":[]}
                """;

        String svg = svgExportService.render(content, SvgBackground.TRANSPARENT);

        assertTrue(svg.contains("A &amp; B &lt;script&gt;&quot;x&quot;&lt;/script&gt;"));
        assertFalse(svg.contains("<script>"));
    }

    @Test
    void svgContainsNodeRectsTextsAndEdgeLines() {
        String svg = svgExportService.render(CONTENT, SvgBackground.TRANSPARENT);

        assertTrue(svg.contains("data-diagramlab-layer=\"nodes\""));
        assertTrue(svg.contains("data-diagramlab-layer=\"edges\""));
        assertTrue(svg.contains("x=\"100\" y=\"50\""));
        assertTrue(svg.contains("x=\"400\" y=\"200\""));
        assertTrue(svg.contains(">Inicio</text>"));
        assertTrue(svg.contains(">Fin</text>"));
        assertTrue(svg.contains("<line x1=\"190\" y1=\"82\" x2=\"490\" y2=\"232\"/>"));
    }

    @Test
    void whiteBackgroundAddsBackgroundRectAndTransparentDoesNot() {
        String white = svgExportService.render(CONTENT, SvgBackground.WHITE);
        String transparent = svgExportService.render(CONTENT, SvgBackground.TRANSPARENT);

        assertTrue(white.contains("data-diagramlab-background=\"white\""));
        assertTrue(white.contains("fill=\"#ffffff\""));
        assertFalse(transparent.contains("data-diagramlab-background"));
    }

    @Test
    void exportSvgChecksDiagramOwnership() {
        Diagram diagram = new Diagram("Diagrama", DiagramType.GENERIC, null, CONTENT, 1);
        ReflectionTestUtils.setField(diagram, "id", UUID.randomUUID());
        when(diagramService.findOwnedDiagram(diagram.getId())).thenReturn(diagram);
        SvgExportService service = new SvgExportService(diagramService, new ObjectMapper());

        String svg = service.exportSvg(diagram.getId(), "white");

        assertTrue(svg.contains("viewBox="));
        verify(diagramService).findOwnedDiagram(diagram.getId());
    }
}
