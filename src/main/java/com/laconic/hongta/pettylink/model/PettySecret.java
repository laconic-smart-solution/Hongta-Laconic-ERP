package com.laconic.hongta.pettylink.model;

public record PettySecret(
        String token,
        String pinHash,
        String salt,
        int failCount,
        String lockedUntil,
        String setAt,
        String resetAck
) {
}
