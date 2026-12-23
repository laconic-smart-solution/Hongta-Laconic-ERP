package com.laconic.hongta.user.dto.request;

import jakarta.validation.constraints.NotNull;
import java.util.List;

public record UserAccessRequest(
        @NotNull List<String> pages,
        @NotNull List<String> caps
) {
}
