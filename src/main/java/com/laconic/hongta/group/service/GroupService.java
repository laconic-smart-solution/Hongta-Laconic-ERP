package com.laconic.hongta.group.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.group.dto.request.GroupRequest;
import com.laconic.hongta.group.dto.response.GroupResponse;

public interface GroupService {

    PageResponse<GroupResponse> search(String query, int page, int size);

    GroupResponse get(long groupId);

    GroupResponse create(GroupRequest request);

    GroupResponse update(long groupId, GroupRequest request);
}
