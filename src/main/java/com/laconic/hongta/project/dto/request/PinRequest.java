package com.laconic.hongta.project.dto.request;

import jakarta.validation.constraints.NotBlank;

public record PinRequest(@NotBlank String pinFlag, String pinNote) {
}
