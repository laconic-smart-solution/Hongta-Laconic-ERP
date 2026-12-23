package com.laconic.hongta.activity.model;

import java.time.LocalDateTime;

public record ActivityLog(
        long logId,
        String actType,
        String entityType,
        String entityKey,
        String detail,
        String actorEmail,
        LocalDateTime createdAt
) {
}
