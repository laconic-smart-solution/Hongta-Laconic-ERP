package com.laconic.hongta.dashboard.web;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.dashboard.model.DashboardFilter;
import com.laconic.hongta.dashboard.service.DashboardService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Query parameters year, month, owner and viewDept fill {@link DashboardFilter}. */
@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService dashboard;

    public DashboardController(DashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping("/summary")
    public ApiResponse<ObjectNode> summary(DashboardFilter filter) {
        return ApiResponse.ok(dashboard.summary(filter));
    }

    @GetMapping("/cards/{key}/projects")
    public ApiResponse<PageResponse<ObjectNode>> card(
            @PathVariable String key,
            DashboardFilter filter,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ApiResponse.ok(dashboard.card(key, filter, q, page, size));
    }

    @GetMapping("/search")
    public ApiResponse<List<ObjectNode>> search(
            DashboardFilter filter,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(required = false) String row,
            @RequestParam(required = false) String card,
            @RequestParam(defaultValue = "25") int limit) {
        return ApiResponse.ok(dashboard.search(filter, q, row, card, limit));
    }
}
