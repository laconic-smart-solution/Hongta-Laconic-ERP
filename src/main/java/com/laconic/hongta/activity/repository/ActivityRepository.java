package com.laconic.hongta.activity.repository;

import com.laconic.hongta.activity.model.ActivityLog;
import com.laconic.hongta.common.PageResult;

public interface ActivityRepository {

    void insert(String actType, String entityType, String entityKey, String detail, String actorEmail);

    PageResult<ActivityLog> search(String query, int page, int size);
}
