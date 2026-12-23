package com.laconic.hongta.auth.validation;

import com.laconic.hongta.auth.dto.request.LoginRequest;
import com.laconic.hongta.common.BusinessException;
import org.springframework.stereotype.Component;

@Component
public class LoginValidator {

    public void validate(LoginRequest request) {
        if (request.password().length() < 8) {
            throw new BusinessException("Password must be at least 8 characters");
        }
    }
}
