package com.diagramlab.backend.module.realtime.service;

import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StableColorResolverTest {

    private final StableColorResolver resolver = new StableColorResolver();

    @Test
    void sameEmailAlwaysGetsSameColor() {
        String first = resolver.colorFor("owner@example.com");
        String second = resolver.colorFor("owner@example.com");

        assertEquals(first, second);
    }

    @Test
    void emailCaseDoesNotChangeColor() {
        assertEquals(resolver.colorFor("Owner@Example.com"), resolver.colorFor("owner@example.com"));
    }

    @Test
    void colorsComeFromPaletteAndVaryBetweenEmails() {
        Set<String> colors = Stream.of(
                        "a@example.com", "b@example.com", "c@example.com",
                        "d@example.com", "e@example.com", "f@example.com")
                .map(resolver::colorFor)
                .collect(Collectors.toSet());

        assertTrue(colors.size() > 1);
        assertTrue(colors.stream().allMatch(color -> color.matches("^#[0-9A-F]{6}$")));
    }
}
