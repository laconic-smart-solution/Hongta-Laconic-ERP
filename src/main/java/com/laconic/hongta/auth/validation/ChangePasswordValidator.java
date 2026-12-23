package com.laconic.hongta.auth.validation;

import com.laconic.hongta.auth.dto.request.ChangePasswordRequest;
import com.laconic.hongta.common.BusinessException;
import org.springframework.stereotype.Component;

@Component
public class ChangePasswordValidator {

    public void validate(ChangePasswordRequest request) {
        if (request.newPassword().length() < 8) {
            throw new BusinessException("New password must be at least 8 characters");
        }
        if (request.newPassword().equals(request.currentPassword())) {
            throw new BusinessException("New password must differ from the current password");
        }
    }
}
