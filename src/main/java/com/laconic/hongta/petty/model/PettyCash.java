package com.laconic.hongta.petty.model;
import java.math.BigDecimal; import java.time.LocalDateTime;
public record PettyCash(long pettyId, Long linkId, String reqNo, String deptCode, BigDecimal amount, String purpose, String statusCode, String requesterEmail, String approvedBy, String paidBy, String slipUrl, String expressNo, String clearNote, LocalDateTime createdAt) {}
