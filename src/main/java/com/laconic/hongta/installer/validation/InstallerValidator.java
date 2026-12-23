package com.laconic.hongta.installer.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.installer.dto.request.InstallerRequest;
import org.springframework.stereotype.Component;

@Component
public class InstallerValidator {
    public void validate(InstallerRequest request) {
        if (request.installerName().length() > 200) throw new BusinessException("Name is too long");
    }
}
