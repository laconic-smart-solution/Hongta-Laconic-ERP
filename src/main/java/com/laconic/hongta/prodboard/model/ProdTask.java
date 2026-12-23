package com.laconic.hongta.prodboard.model;
import java.time.LocalDateTime;
public record ProdTask(long taskId, Long projectId, Long productId, String stepKey, String stepLabel, String deptName, String statusCode, String assigneeName, LocalDateTime startedAt, String startedBy, LocalDateTime finishedAt, String finishedBy, Integer sortNo) {}
