package com.laconic.hongta.auth.service;

import com.laconic.hongta.auth.dto.request.ChangePasswordRequest;
import com.laconic.hongta.auth.dto.request.LoginRequest;
import com.laconic.hongta.auth.dto.request.ProfileRequest;
import com.laconic.hongta.auth.dto.response.LoginResponse;
import com.laconic.hongta.auth.dto.response.MeResponse;

public interface AuthService {

    LoginResponse login(LoginRequest request);

    LoginResponse register(LoginRequest request);

    MeResponse me();

    MeResponse completeProfile(ProfileRequest request);

    void changePassword(ChangePasswordRequest request);
}
