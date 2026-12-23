package com.laconic.hongta.followup.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.followup.dto.request.FollowupRequest;
import com.laconic.hongta.followup.dto.response.FollowupResponse;

public interface FollowupService {
    PageResponse<FollowupResponse> search(String query, int page, int size);
    FollowupResponse get(long id);
    FollowupResponse create(FollowupRequest request);
    FollowupResponse update(long id, FollowupRequest request);
}
