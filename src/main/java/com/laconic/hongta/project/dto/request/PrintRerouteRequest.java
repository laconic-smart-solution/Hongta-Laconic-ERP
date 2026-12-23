package com.laconic.hongta.project.dto.request;

import jakarta.validation.constraints.NotBlank;

public record PrintRerouteRequest(
        boolean diecut,
        @NotBlank String reason,
        String expectedStamp
) {
}
