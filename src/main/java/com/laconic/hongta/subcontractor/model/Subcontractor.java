package com.laconic.hongta.subcontractor.model;

import java.time.LocalDateTime;

public record Subcontractor(
        long subId, String subName, String phone, String zoneName, String notes, String sourceText, String activeFlag, java.time.LocalDateTime createdAt, String createdBy
) {
}
