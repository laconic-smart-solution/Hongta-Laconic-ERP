package com.laconic.hongta.document.dto.response;
import java.math.BigDecimal;
import java.time.LocalDate;
public record DocumentLinkResponse(boolean found, Long erpId, String docType, String docNo, BigDecimal amount, LocalDate docDate, String customerName) {}
