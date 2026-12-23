package com.laconic.hongta.project.dto.response;

import com.laconic.hongta.project.model.ProjectStage;
import java.time.LocalDateTime;

public record StageResponse(
        long stageId, long projectId, String stageCode, String statusCode, String statusNote,
        LocalDateTime startedAt, LocalDateTime finishedAt, String assigneeName, Integer sortNo
) {
    public static StageResponse from(ProjectStage row) {
        return new StageResponse(row.stageId(), row.projectId(), row.stageCode(), row.statusCode(), row.statusNote(),
                row.startedAt(), row.finishedAt(), row.assigneeName(), row.sortNo());
    }
}
