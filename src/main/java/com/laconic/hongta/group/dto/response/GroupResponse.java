package com.laconic.hongta.group.dto.response;

import com.laconic.hongta.group.model.CustomerGroup;

public record GroupResponse(long groupId, String groupCode, String groupName, String description, Long companyId) {
    public static GroupResponse from(CustomerGroup group) {
        return new GroupResponse(group.groupId(), group.groupCode(), group.groupName(), group.description(), group.companyId());
    }
}
