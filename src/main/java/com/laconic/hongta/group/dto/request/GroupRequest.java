package com.laconic.hongta.group.dto.request;

import jakarta.validation.constraints.NotBlank;

public record GroupRequest(
        @NotBlank String groupCode,
        @NotBlank String groupName,
        String description
) {
}
