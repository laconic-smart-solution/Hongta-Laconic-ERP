package com.laconic.hongta.installer.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.installer.dto.request.InstallerRequest;
import com.laconic.hongta.installer.dto.response.InstallerResponse;
import com.laconic.hongta.installer.service.InstallerService;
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
@RequestMapping("/api/v1/installers")
public class InstallerController {

    private final InstallerService service;

    public InstallerController(InstallerService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<InstallerResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.search(q, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<InstallerResponse> get(@PathVariable long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<InstallerResponse> create(@Valid @RequestBody InstallerRequest request) {
        return ApiResponse.ok(service.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<InstallerResponse> update(@PathVariable long id, @Valid @RequestBody InstallerRequest request) {
        return ApiResponse.ok(service.update(id, request));
    }
}
