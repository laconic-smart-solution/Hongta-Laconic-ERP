package com.laconic.hongta.activity.validation;

import org.springframework.stereotype.Component;

@Component
public class ActivityValidator {

    public void validateQuery(int page, int size) {
        if (page < 0 || size < 0) {
            throw new com.laconic.hongta.common.BusinessException("page and size must be positive");
        }
    }
}
