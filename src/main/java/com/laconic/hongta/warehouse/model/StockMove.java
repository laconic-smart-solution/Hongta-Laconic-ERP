package com.laconic.hongta.warehouse.model;
import java.math.BigDecimal; import java.time.LocalDateTime;
public record StockMove(long moveId, long itemId, String moveType, BigDecimal qty, String reason, String refEoNo, String statusCode, String sig1By, LocalDateTime sig1At, String sig2By, LocalDateTime sig2At, String photoUrl, LocalDateTime createdAt, String createdBy) {}
