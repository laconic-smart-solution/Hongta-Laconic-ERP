package com.laconic.hongta.followup.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.followup.dto.request.FollowupRequest;
import com.laconic.hongta.followup.dto.response.FollowupResponse;
import com.laconic.hongta.followup.service.FollowupService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/followups")
public class FollowupController {

    private final FollowupService service;

    public FollowupController(FollowupService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<FollowupResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.search(q, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<FollowupResponse> get(@PathVariable long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<FollowupResponse> create(@Valid @RequestBody FollowupRequest request) {
        return ApiResponse.ok(service.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<FollowupResponse> update(@PathVariable long id, @Valid @RequestBody FollowupRequest request) {
        return ApiResponse.ok(service.update(id, request));
    }
}
