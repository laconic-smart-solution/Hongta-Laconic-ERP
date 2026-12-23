package com.laconic.hongta.group.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.group.dto.request.GroupRequest;
import com.laconic.hongta.group.dto.response.GroupResponse;
import com.laconic.hongta.group.service.GroupService;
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
@RequestMapping("/api/v1/groups")
public class GroupController {

    private final GroupService groupService;

    public GroupController(GroupService groupService) {
        this.groupService = groupService;
    }

    @GetMapping
    public ApiResponse<PageResponse<GroupResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(groupService.search(q, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<GroupResponse> get(@PathVariable long id) {
        return ApiResponse.ok(groupService.get(id));
    }

    @PostMapping
    public ApiResponse<GroupResponse> create(@Valid @RequestBody GroupRequest request) {
        return ApiResponse.ok(groupService.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<GroupResponse> update(@PathVariable long id, @Valid @RequestBody GroupRequest request) {
        return ApiResponse.ok(groupService.update(id, request));
    }
}
