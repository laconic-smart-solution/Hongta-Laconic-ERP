package com.laconic.hongta.followup.model;
import java.math.BigDecimal; import java.time.LocalDateTime;
public record CreditWait(long waitId, Long projectId, String docNo, BigDecimal amount, String statusCode, String note, LocalDateTime createdAt) {}
