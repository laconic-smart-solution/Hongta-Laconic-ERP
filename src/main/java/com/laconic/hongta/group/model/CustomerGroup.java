package com.laconic.hongta.group.model;

public record CustomerGroup(
        long groupId,
        String groupCode,
        String groupName,
        String description,
        Long companyId
) {
}
