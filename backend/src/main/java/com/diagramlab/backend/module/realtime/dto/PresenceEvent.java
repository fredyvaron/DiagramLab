package com.diagramlab.backend.module.realtime.dto;

import java.time.Instant;

public record PresenceEvent(String type, String email, String color, Instant timestamp) {
}
