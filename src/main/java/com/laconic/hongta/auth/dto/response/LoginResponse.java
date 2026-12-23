package com.laconic.hongta.auth.dto.response;

public record LoginResponse(String token, MeResponse user) {
}
