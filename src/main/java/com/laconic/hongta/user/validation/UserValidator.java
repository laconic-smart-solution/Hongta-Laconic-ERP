package com.laconic.hongta.user.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.HongtaCatalog;
import com.laconic.hongta.user.dto.request.UserAccessRequest;
import com.laconic.hongta.user.dto.request.UserRequest;
import org.springframework.stereotype.Component;

@Component
public class UserValidator {

    public void validateCreate(UserRequest request) {
        validate(request);
        if (request.password() == null || request.password().length() < 8) {
            throw new BusinessException("Password must be at least 8 characters");
        }
    }

    public void validate(UserRequest request) {
        if (request.roleCode() != null && !request.roleCode().isBlank()
                && !request.roleCode().equals("admin") && !request.roleCode().equals("member")) {
            throw new BusinessException("roleCode must be admin or member");
        }
        // Profile form stores Thai job titles as free text; only catalog keys must validate.
        if (request.positionKey() != null && !request.positionKey().isBlank()) {
            boolean known = HongtaCatalog.PRESETS.stream()
                    .anyMatch(preset -> preset.key().equals(request.positionKey()));
            if (known) {
                HongtaCatalog.requirePreset(request.positionKey());
            }
        }
    }

    public void validateAccess(UserAccessRequest request) {
        for (String page : request.pages()) {
            if (!HongtaCatalog.PAGES.contains(page)) {
                throw new BusinessException("Unknown page " + page);
            }
        }
        for (String cap : request.caps()) {
            if (!HongtaCatalog.CAPS.contains(cap)) {
                throw new BusinessException("Unknown capability " + cap);
            }
        }
    }
}
