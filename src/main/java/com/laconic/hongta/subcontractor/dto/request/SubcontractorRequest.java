package com.laconic.hongta.subcontractor.dto.request;

import jakarta.validation.constraints.NotBlank;

public record SubcontractorRequest(
        @NotBlank String subName, String phone, String zoneName, String notes, String sourceText, String activeFlag
) {
}
