package com.laconic.hongta.support.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.support.dto.request.SupportTicketRequest;
import com.laconic.hongta.support.dto.response.SupportTicketResponse;
import com.laconic.hongta.support.service.SupportTicketService;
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
@RequestMapping("/api/v1/support/tickets")
public class SupportTicketController {

    private final SupportTicketService service;

    public SupportTicketController(SupportTicketService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<SupportTicketResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.search(q, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<SupportTicketResponse> get(@PathVariable long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<SupportTicketResponse> create(@Valid @RequestBody SupportTicketRequest request) {
        return ApiResponse.ok(service.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<SupportTicketResponse> update(@PathVariable long id, @Valid @RequestBody SupportTicketRequest request) {
        return ApiResponse.ok(service.update(id, request));
    }
}
