package com.laconic.hongta.project.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CommissionResponse(
        long projectId, String eoNo, String ownerName, LocalDate soDate, LocalDate ivDate,
        boolean withinThreeMonths, BigDecimal amount
) {
}
