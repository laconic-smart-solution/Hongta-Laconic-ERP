package com.laconic.hongta.project.dto.request;

import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record CloseRequest(@NotBlank String closeStatus, LocalDate closeDate) {
}
