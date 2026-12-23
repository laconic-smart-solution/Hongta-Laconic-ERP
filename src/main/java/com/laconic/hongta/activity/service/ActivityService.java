package com.laconic.hongta.activity.service;

import com.laconic.hongta.activity.dto.response.ActivityResponse;
import com.laconic.hongta.common.PageResponse;

public interface ActivityService {

    void record(String actType, String entityType, String entityKey, String detail);

    PageResponse<ActivityResponse> search(String query, int page, int size);
}
