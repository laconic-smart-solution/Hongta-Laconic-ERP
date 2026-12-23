package com.laconic.hongta.auth.web;

import com.laconic.hongta.auth.dto.request.ChangePasswordRequest;
import com.laconic.hongta.auth.dto.request.LoginRequest;
import com.laconic.hongta.auth.dto.request.ProfileRequest;
import com.laconic.hongta.auth.dto.response.LoginResponse;
import com.laconic.hongta.auth.dto.response.MeResponse;
import com.laconic.hongta.auth.service.AuthService;
import com.laconic.hongta.common.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.ok(authService.login(request));
    }

    @PostMapping("/register")
    public ApiResponse<LoginResponse> register(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.ok(authService.register(request));
    }

    @GetMapping("/me")
    public ApiResponse<MeResponse> me() {
        return ApiResponse.ok(authService.me());
    }

    @PostMapping("/profile")
    public ApiResponse<MeResponse> completeProfile(@Valid @RequestBody ProfileRequest request) {
        return ApiResponse.ok(authService.completeProfile(request));
    }

    @PostMapping("/password")
    public ApiResponse<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        authService.changePassword(request);
        return ApiResponse.ok(null);
    }
}
