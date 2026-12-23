package com.laconic.hongta.subcontractor.dto.response;

import com.laconic.hongta.subcontractor.model.Subcontractor;
import java.time.LocalDateTime;

public record SubcontractorResponse(
        long subId, String subName, String phone, String zoneName, String notes, String sourceText, String activeFlag, java.time.LocalDateTime createdAt, String createdBy
) {
    public static SubcontractorResponse from(Subcontractor row, boolean showMoney) {
        return new SubcontractorResponse(row.subId(), row.subName(), row.phone(), row.zoneName(), row.notes(), row.sourceText(), row.activeFlag(), row.createdAt(), row.createdBy());
    }
}
