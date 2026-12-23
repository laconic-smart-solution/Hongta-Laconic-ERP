package com.laconic.hongta.prodboard.dto.response;
import com.laconic.hongta.prodboard.model.ProdTask; import java.time.LocalDateTime;
public record ProdTaskResponse(long taskId, Long projectId, Long productId, String stepKey, String stepLabel, String deptName, String statusCode, String assigneeName, LocalDateTime startedAt, String startedBy, LocalDateTime finishedAt, String finishedBy, Integer sortNo) {
    public static ProdTaskResponse from(ProdTask row) { return new ProdTaskResponse(row.taskId(), row.projectId(), row.productId(), row.stepKey(), row.stepLabel(), row.deptName(), row.statusCode(), row.assigneeName(), row.startedAt(), row.startedBy(), row.finishedAt(), row.finishedBy(), row.sortNo()); }
}
