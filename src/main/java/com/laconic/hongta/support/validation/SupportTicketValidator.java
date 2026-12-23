package com.laconic.hongta.support.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.support.dto.request.SupportTicketRequest;
import org.springframework.stereotype.Component;

@Component
public class SupportTicketValidator {
    public void validate(SupportTicketRequest request) {
        if (request == null) { throw new BusinessException("Request is required"); }
    }
}
