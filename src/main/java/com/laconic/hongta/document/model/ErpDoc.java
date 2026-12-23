package com.laconic.hongta.document.model;
import java.math.BigDecimal;
import java.time.LocalDate;
public record ErpDoc(Long id, String docNo, BigDecimal amount, LocalDate docDate, Long customerId, String customerName, String orderType) {}
