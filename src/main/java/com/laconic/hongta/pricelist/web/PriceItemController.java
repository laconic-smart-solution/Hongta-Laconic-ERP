package com.laconic.hongta.pricelist.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.pricelist.dto.request.PriceItemRequest;
import com.laconic.hongta.pricelist.dto.response.PriceItemResponse;
import com.laconic.hongta.pricelist.service.PriceItemService;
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
@RequestMapping("/api/v1/price-items")
public class PriceItemController {

    private final PriceItemService service;

    public PriceItemController(PriceItemService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<PageResponse<PriceItemResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.search(q, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<PriceItemResponse> get(@PathVariable long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<PriceItemResponse> create(@Valid @RequestBody PriceItemRequest request) {
        return ApiResponse.ok(service.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<PriceItemResponse> update(@PathVariable long id, @Valid @RequestBody PriceItemRequest request) {
        return ApiResponse.ok(service.update(id, request));
    }
}
