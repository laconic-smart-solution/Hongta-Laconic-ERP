package com.laconic.hongta.auth.dto.request;

import jakarta.validation.constraints.NotBlank;

public record ProfileRequest(
        @NotBlank String firstName,
        @NotBlank String lastName,
        @NotBlank String nickname,
        String phone,
        @NotBlank String department,
        @NotBlank String position
) {
}
