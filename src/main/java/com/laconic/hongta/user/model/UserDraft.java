package com.laconic.hongta.user.model;

public record UserDraft(
        String email,
        String passwordHash,
        String displayName,
        String department,
        String extraDepts,
        String roleCode,
        String positionKey,
        String activeFlag,
        String paulFlag
) {
}
