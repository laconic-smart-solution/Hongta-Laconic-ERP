package com.laconic.hongta.auth.dto.response;

import java.util.Set;

public record MeResponse(
        long userId,
        String email,
        String displayName,
        String department,
        String extraDepts,
        String roleCode,
        String positionKey,
        boolean paul,
        boolean needsProfile,
        boolean pendingApproval,
        Set<String> pages,
        Set<String> caps
) {
}
