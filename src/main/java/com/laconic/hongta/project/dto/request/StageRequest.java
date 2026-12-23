package com.laconic.hongta.project.dto.request;

import jakarta.validation.constraints.NotBlank;

public record StageRequest(
        @NotBlank String stageCode,
        String statusCode,
        String statusNote,
        String assigneeName
) {
}
