package com.laconic.hongta.followup.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.followup.dto.request.FollowupRequest;
import org.springframework.stereotype.Component;

@Component
public class FollowupValidator {
    public void validate(FollowupRequest request) {
        if (request.statusCode() != null && !request.statusCode().isBlank() && !com.laconic.hongta.common.HongtaConstants.FOLLOWUP_STATUS.contains(request.statusCode())) throw new BusinessException("Unknown follow-up status");
    }
}
