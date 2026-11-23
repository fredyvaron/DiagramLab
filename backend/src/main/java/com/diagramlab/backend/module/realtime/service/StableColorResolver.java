package com.diagramlab.backend.module.realtime.service;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Component;

@Component
public class StableColorResolver {

    private static final List<String> PALETTE = List.of(
            "#2563EB", "#16A34A", "#DC2626", "#9333EA",
            "#0891B2", "#EA580C", "#DB2777", "#4F46E5"
    );

    public String colorFor(String email) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        int hash = 0x811C9DC5;
        for (byte value : normalized.getBytes(StandardCharsets.UTF_8)) {
            hash ^= value;
            hash *= 16777619;
        }
        return PALETTE.get(Math.floorMod(hash, PALETTE.size()));
    }
}
