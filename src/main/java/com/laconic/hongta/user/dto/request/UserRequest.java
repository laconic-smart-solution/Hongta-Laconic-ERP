package com.laconic.hongta.user.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record UserRequest(
        @NotBlank @Email String email,
        @NotBlank String displayName,
        String department,
        String extraDepts,
        String roleCode,
        String positionKey,
        String password,
        String activeFlag,
        String paulFlag
) {
}
