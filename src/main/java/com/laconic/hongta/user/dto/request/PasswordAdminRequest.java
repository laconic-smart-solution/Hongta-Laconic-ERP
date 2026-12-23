package com.laconic.hongta.user.dto.request;

import jakarta.validation.constraints.NotBlank;

public record PasswordAdminRequest(
        @NotBlank String action,
        String uid
) {
}
