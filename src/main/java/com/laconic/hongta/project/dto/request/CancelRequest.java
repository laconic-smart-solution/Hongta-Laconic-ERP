package com.laconic.hongta.project.dto.request;

import jakarta.validation.constraints.NotBlank;

public record CancelRequest(@NotBlank String cancelStatus) {
}
