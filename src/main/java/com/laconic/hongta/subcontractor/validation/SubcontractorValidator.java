package com.laconic.hongta.subcontractor.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.subcontractor.dto.request.SubcontractorRequest;
import org.springframework.stereotype.Component;

@Component
public class SubcontractorValidator {
    public void validate(SubcontractorRequest request) {
        if (request.subName().length() > 200) throw new BusinessException("Name is too long");
    }
}
