package com.diagramlab.backend.module.observability;

import java.util.regex.Pattern;

/**
 * Replaces identifier-like path segments with fixed placeholders so request paths can be used as
 * metric tags and log fields without leaking values or creating unbounded cardinality.
 */
public final class SanitizedPath {

    private static final String UNKNOWN = "unknown";
    private static final String PLACEHOLDER_ID = "{id}";
    private static final String PLACEHOLDER_TOKEN = "{token}";
    private static final String PLACEHOLDER_OPAQUE = "{opaque}";
    private static final String PLACEHOLDER_EMAIL = "{email}";

    private static final Pattern UUID_SEGMENT = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern SHARED_TOKEN_SEGMENT = Pattern.compile("[A-Za-z0-9_-]{20,}={0,2}");
    private static final Pattern OPAQUE_SEGMENT = Pattern.compile("[A-Za-z0-9]{24,}");
    private static final Pattern EMAIL_SEGMENT = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");

    private SanitizedPath() {
    }

    public static String sanitize(String requestUri) {
        if (requestUri == null || requestUri.isBlank()) {
            return UNKNOWN;
        }
        String path = removeQueryAndFragment(requestUri);
        if (path.isEmpty()) {
            return UNKNOWN;
        }
        String[] segments = path.split("/", -1);
        for (int i = 0; i < segments.length; i++) {
            String segment = segments[i];
            if (UUID_SEGMENT.matcher(segment).matches()) {
                segments[i] = PLACEHOLDER_ID;
            } else if (EMAIL_SEGMENT.matcher(segment).matches()) {
                segments[i] = PLACEHOLDER_EMAIL;
            } else if (isSharedTokenSegment(segments, i) && SHARED_TOKEN_SEGMENT.matcher(segment).matches()) {
                segments[i] = PLACEHOLDER_TOKEN;
            } else if (OPAQUE_SEGMENT.matcher(segment).matches()) {
                segments[i] = PLACEHOLDER_OPAQUE;
            }
        }
        return String.join("/", segments);
    }

    private static String removeQueryAndFragment(String requestUri) {
        int query = requestUri.indexOf('?');
        int fragment = requestUri.indexOf('#');
        int end = query < 0 ? fragment : (fragment < 0 ? query : Math.min(query, fragment));
        return end < 0 ? requestUri : requestUri.substring(0, end);
    }

    private static boolean isSharedTokenSegment(String[] segments, int index) {
        if (index < 3 || segments.length == 0) {
            return false;
        }
        int apiIndex = segments[0].isEmpty() ? 1 : 0;
        return index == apiIndex + 3
                && "api".equalsIgnoreCase(segments[apiIndex])
                && "v1".equalsIgnoreCase(segments[apiIndex + 1])
                && "shared".equalsIgnoreCase(segments[apiIndex + 2]);
    }
}
