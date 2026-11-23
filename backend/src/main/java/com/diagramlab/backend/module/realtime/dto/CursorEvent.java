package com.diagramlab.backend.module.realtime.dto;

import java.time.Instant;

public record CursorEvent(String email, double x, double y, Instant timestamp) {
}
