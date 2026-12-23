package com.laconic.hongta.group.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.group.dto.request.GroupRequest;
import org.springframework.stereotype.Component;

@Component
public class GroupValidator {

    public void validate(GroupRequest request) {
        if (request.groupCode().length() > 80 || request.groupName().length() > 200) {
            throw new BusinessException("Group code or name is too long");
        }
    }
}
