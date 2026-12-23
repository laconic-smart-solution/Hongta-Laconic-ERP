package com.laconic.hongta.activity.web;

import com.laconic.hongta.activity.dto.response.ActivityResponse;
import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.activity.validation.ActivityValidator;
import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/activity")
public class ActivityController {

    private final ActivityService activityService;
    private final ActivityValidator activityValidator;

    public ActivityController(ActivityService activityService, ActivityValidator activityValidator) {
        this.activityService = activityService;
        this.activityValidator = activityValidator;
    }

    @GetMapping
    public ApiResponse<PageResponse<ActivityResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        activityValidator.validateQuery(page, size);
        return ApiResponse.ok(activityService.search(q, page, size));
    }
}
