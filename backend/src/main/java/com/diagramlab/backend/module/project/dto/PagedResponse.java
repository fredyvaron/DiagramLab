package com.diagramlab.backend.module.project.dto;

import java.util.List;

public record PagedResponse<T>(
        List<T> items,
        long total,
        int page,
        int size
) {
    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 100;

    public static int normalizePage(Integer page) {
        return page == null || page < 0 ? 0 : page;
    }

    public static int normalizeSize(Integer size) {
        return size == null || size < 1 ? DEFAULT_SIZE : Math.min(size, MAX_SIZE);
    }
}
