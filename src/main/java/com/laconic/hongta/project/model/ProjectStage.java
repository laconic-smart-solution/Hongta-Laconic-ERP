package com.laconic.hongta.project.model;

import java.time.LocalDateTime;

public record ProjectStage(
        long stageId,
        long projectId,
        String stageCode,
        String statusCode,
        String statusNote,
        LocalDateTime startedAt,
        LocalDateTime finishedAt,
        String assigneeName,
        Integer sortNo
) {
}
