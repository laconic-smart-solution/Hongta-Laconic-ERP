package com.laconic.hongta.subcontractor.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.subcontractor.dto.request.SubcontractorRequest;
import com.laconic.hongta.subcontractor.dto.response.SubcontractorResponse;
import com.laconic.hongta.subcontractor.service.SubcontractorService;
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
@RequestMapping("/api/v1/subcontractors")
public class SubcontractorController {

    private final SubcontractorService service;

    public SubcontractorController(SubcontractorService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<SubcontractorResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.search(q, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<SubcontractorResponse> get(@PathVariable long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<SubcontractorResponse> create(@Valid @RequestBody SubcontractorRequest request) {
        return ApiResponse.ok(service.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<SubcontractorResponse> update(@PathVariable long id, @Valid @RequestBody SubcontractorRequest request) {
        return ApiResponse.ok(service.update(id, request));
    }
}
