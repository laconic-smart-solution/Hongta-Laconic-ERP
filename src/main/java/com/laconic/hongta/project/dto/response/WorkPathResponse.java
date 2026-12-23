package com.laconic.hongta.project.dto.response;

import com.laconic.hongta.project.model.WorkPathRow;
import java.time.LocalDate;

public record WorkPathResponse(
        long projectId, String eoNo, String stage, String customerName, LocalDate soDate,
        Long ageDays, Integer slaDays, boolean overSla
) {
    public static WorkPathResponse from(WorkPathRow row, Integer slaDays) {
        boolean over = slaDays != null && row.ageDays() != null && row.ageDays() > slaDays;
        return new WorkPathResponse(row.projectId(), row.eoNo(), row.stage(), row.customerName(), row.soDate(),
                row.ageDays(), slaDays, over);
    }
}
