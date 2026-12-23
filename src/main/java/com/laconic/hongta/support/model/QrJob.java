package com.laconic.hongta.support.model;
import java.time.LocalDateTime;
public record QrJob(long qrId, Long projectId, String qrCode, String statusCode, String note, LocalDateTime createdAt) {}
