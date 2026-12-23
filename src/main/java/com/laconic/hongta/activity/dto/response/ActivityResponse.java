package com.laconic.hongta.activity.dto.response;

import com.laconic.hongta.activity.model.ActivityLog;
import java.time.LocalDateTime;

public record ActivityResponse(
        long logId,
        String actType,
        String entityType,
        String entityKey,
        String detail,
        String actorEmail,
        LocalDateTime createdAt
) {
    public static ActivityResponse from(ActivityLog log) {
        return new ActivityResponse(log.logId(), log.actType(), log.entityType(), log.entityKey(),
                log.detail(), log.actorEmail(), log.createdAt());
    }
}
