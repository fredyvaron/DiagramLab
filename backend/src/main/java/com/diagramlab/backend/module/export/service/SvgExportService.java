package com.diagramlab.backend.module.export.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import com.diagramlab.backend.exception.InvalidDiagramContentException;
import com.diagramlab.backend.module.diagram.entity.Diagram;
import com.diagramlab.backend.module.diagram.service.DiagramService;
import com.diagramlab.backend.module.export.entity.SvgBackground;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class SvgExportService {

    private static final double DEFAULT_WIDTH = 180;
    private static final double DEFAULT_HEIGHT = 64;
    private static final double PADDING = 24;
    private static final double EMPTY_WIDTH = 640;
    private static final double EMPTY_HEIGHT = 360;

    private final DiagramService diagramService;
    private final ObjectMapper objectMapper;

    public SvgExportService(DiagramService diagramService, ObjectMapper objectMapper) {
        this.diagramService = diagramService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public String exportSvg(UUID diagramId, String background) {
        SvgBackground svgBackground = SvgBackground.from(background);
        Diagram diagram = diagramService.findOwnedDiagram(diagramId);
        return render(diagram.getContent(), svgBackground);
    }

    public String render(String content, SvgBackground background) {
        JsonNode contentRoot = parse(content);
        JsonNode graphRoot = contentRoot.path("snapshot");
        if (!graphRoot.isObject() || !graphRoot.has("nodes") || !graphRoot.has("edges")) {
            graphRoot = contentRoot;
        }

        List<RenderedNode> nodes = readNodes(graphRoot.path("nodes"));
        Map<String, RenderedNode> nodesById = new LinkedHashMap<>();
        for (RenderedNode node : nodes) {
            nodesById.put(node.id(), node);
        }
        List<RenderedEdge> edges = readEdges(graphRoot.path("edges"), nodesById);
        Bounds bounds = calculateBounds(nodes);

        StringBuilder svg = new StringBuilder(512);
        svg.append("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"")
                .append(format(bounds.x())).append(' ')
                .append(format(bounds.y())).append(' ')
                .append(format(bounds.width())).append(' ')
                .append(format(bounds.height()))
                .append("\" width=\"").append(format(bounds.width()))
                .append("\" height=\"").append(format(bounds.height())).append("\">");

        if (background == SvgBackground.WHITE) {
            svg.append("<rect data-diagramlab-background=\"white\" x=\"")
                    .append(format(bounds.x())).append("\" y=\"").append(format(bounds.y()))
                    .append("\" width=\"").append(format(bounds.width()))
                    .append("\" height=\"").append(format(bounds.height()))
                    .append("\" fill=\"#ffffff\"/>");
        }

        svg.append("<g data-diagramlab-layer=\"edges\" fill=\"none\" stroke=\"#94a3b8\" stroke-width=\"2\">");
        for (RenderedEdge edge : edges) {
            svg.append("<line x1=\"").append(format(edge.x1())).append("\" y1=\"").append(format(edge.y1()))
                    .append("\" x2=\"").append(format(edge.x2())).append("\" y2=\"").append(format(edge.y2()))
                    .append("\"/>");
        }
        svg.append("</g><g data-diagramlab-layer=\"nodes\">");
        for (RenderedNode node : nodes) {
            svg.append("<rect x=\"").append(format(node.x())).append("\" y=\"").append(format(node.y()))
                    .append("\" width=\"").append(format(node.width()))
                    .append("\" height=\"").append(format(node.height()))
                    .append("\" rx=\"8\" fill=\"#f8fafc\" stroke=\"#334155\" stroke-width=\"2\"/>")
                    .append("<text x=\"").append(format(node.x() + node.width() / 2))
                    .append("\" y=\"").append(format(node.y() + node.height() / 2))
                    .append("\" text-anchor=\"middle\" dominant-baseline=\"middle\" "
                            + "font-family=\"sans-serif\" font-size=\"14\" fill=\"#0f172a\">")
                    .append(escapeXml(node.label())).append("</text>");
        }
        svg.append("</g></svg>");
        return svg.toString();
    }

    private JsonNode parse(String content) {
        JsonNode root;
        try {
            root = objectMapper.readTree(content);
        } catch (JacksonException exception) {
            throw new InvalidDiagramContentException("el JSON no es válido");
        }
        if (root == null || !root.isObject()) {
            throw new InvalidDiagramContentException("se espera un objeto JSON");
        }
        return root;
    }

    private List<RenderedNode> readNodes(JsonNode nodesNode) {
        List<RenderedNode> nodes = new ArrayList<>();
        if (!nodesNode.isArray()) {
            return nodes;
        }
        for (JsonNode node : nodesNode) {
            String id = endpointId(node.path("id"));
            if (id.isBlank()) {
                continue;
            }
            JsonNode position = node.path("position");
            double x = number(position, "x", 0);
            double y = number(position, "y", 0);
            JsonNode style = node.path("style");
            double width = positiveNumber(style, "width", DEFAULT_WIDTH);
            double height = positiveNumber(style, "height", DEFAULT_HEIGHT);
            JsonNode data = node.path("data");
            String label = data.path("label").asText();
            if (label == null || label.isBlank()) {
                label = data.path("name").asText();
            }
            if (label == null || label.isBlank()) {
                label = id;
            }
            nodes.add(new RenderedNode(id, x, y, width, height, label));
        }
        return nodes;
    }

    private List<RenderedEdge> readEdges(JsonNode edgesNode, Map<String, RenderedNode> nodesById) {
        List<RenderedEdge> edges = new ArrayList<>();
        if (!edgesNode.isArray()) {
            return edges;
        }
        for (JsonNode edge : edgesNode) {
            RenderedNode source = nodesById.get(endpointId(edge.path("source")));
            RenderedNode target = nodesById.get(endpointId(edge.path("target")));
            if (source == null || target == null) {
                continue;
            }
            edges.add(new RenderedEdge(
                    source.x() + source.width() / 2,
                    source.y() + source.height() / 2,
                    target.x() + target.width() / 2,
                    target.y() + target.height() / 2
            ));
        }
        return edges;
    }

    private Bounds calculateBounds(List<RenderedNode> nodes) {
        if (nodes.isEmpty()) {
            return new Bounds(0, 0, EMPTY_WIDTH, EMPTY_HEIGHT);
        }
        double minX = Double.POSITIVE_INFINITY;
        double minY = Double.POSITIVE_INFINITY;
        double maxX = Double.NEGATIVE_INFINITY;
        double maxY = Double.NEGATIVE_INFINITY;
        for (RenderedNode node : nodes) {
            minX = Math.min(minX, node.x());
            minY = Math.min(minY, node.y());
            maxX = Math.max(maxX, node.x() + node.width());
            maxY = Math.max(maxY, node.y() + node.height());
        }
        return new Bounds(minX - PADDING, minY - PADDING,
                maxX - minX + 2 * PADDING, maxY - minY + 2 * PADDING);
    }

    private String endpointId(JsonNode node) {
        String value = node.isTextual() ? node.asText() : node.path("id").asText();
        return value == null ? "" : value;
    }

    private double positiveNumber(JsonNode node, String field, double fallback) {
        double value = number(node, field, fallback);
        return value > 0 ? value : fallback;
    }

    private double number(JsonNode node, String field, double fallback) {
        JsonNode value = node.path(field);
        if (value.isNumber()) {
            return value.asDouble();
        }
        if (value.isTextual()) {
            String numeric = value.asText().trim().replace(',', '.').replaceAll("[^0-9.\\-]", "");
            try {
                double parsed = Double.parseDouble(numeric);
                return Double.isFinite(parsed) ? parsed : fallback;
            } catch (NumberFormatException exception) {
                return fallback;
            }
        }
        return fallback;
    }

    private String escapeXml(String value) {
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    private String format(double value) {
        if (Math.abs(value - Math.rint(value)) < 1e-9) {
            return Long.toString(Math.round(value));
        }
        return String.format(Locale.ROOT, "%.2f", value)
                .replaceAll("0+$", "")
                .replaceAll("\\.$", "");
    }

    private record RenderedNode(String id, double x, double y, double width, double height, String label) {
    }

    private record RenderedEdge(double x1, double y1, double x2, double y2) {
    }

    private record Bounds(double x, double y, double width, double height) {
    }
}
