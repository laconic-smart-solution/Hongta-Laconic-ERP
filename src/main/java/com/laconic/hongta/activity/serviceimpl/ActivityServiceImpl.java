package com.laconic.hongta.activity.serviceimpl;

import com.laconic.hongta.activity.dto.response.ActivityResponse;
import com.laconic.hongta.activity.repository.ActivityRepository;
import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.PageResponse;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActivityServiceImpl implements ActivityService {

    private final ActivityRepository activityRepository;
    private final AccessGuard access;

    public ActivityServiceImpl(ActivityRepository activityRepository, AccessGuard access) {
        this.activityRepository = activityRepository;
        this.access = access;
    }

    @Override
    public void record(String actType, String entityType, String entityKey, String detail) {
        String actor = access.current().email();
        try {
            activityRepository.insert(actType, entityType, entityKey, detail, actor);
        } catch (DataAccessException exception) {
            String message = exception.getMostSpecificCause().getMessage();
            if (message == null || !message.contains("ORA-00942")) {
                throw exception;
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ActivityResponse> search(String query, int page, int size) {
        access.requirePage("activity");
        var result = activityRepository.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(ActivityResponse::from).toList(),
                result.total(), result.page(), result.size());
    }
}
