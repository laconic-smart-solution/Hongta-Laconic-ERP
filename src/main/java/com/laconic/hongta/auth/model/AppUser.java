package com.laconic.hongta.auth.model;

import java.util.Set;

public record AppUser(
        long userId,
        String email,
        String passwordHash,
        String displayName,
        String department,
        String extraDepts,
        String roleCode,
        String positionKey,
        String activeFlag,
        String paulFlag,
        Set<String> pages,
        Set<String> caps
) {
}
