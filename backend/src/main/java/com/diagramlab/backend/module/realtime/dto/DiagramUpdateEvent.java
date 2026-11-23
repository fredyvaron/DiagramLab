package com.diagramlab.backend.module.realtime.dto;

import java.time.Instant;

public record DiagramUpdateEvent(String email, String content, long version, Instant timestamp) {
}
