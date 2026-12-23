package com.laconic.hongta.store.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.store.dto.request.StoreBatchRequest;
import com.laconic.hongta.store.service.StoreService;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/store")
public class StoreController {

    private final StoreService storeService;

    public StoreController(StoreService storeService) {
        this.storeService = storeService;
    }

    @GetMapping("/{collection}")
    public ApiResponse<PageResponse<Map<String, Object>>> list(
            @PathVariable String collection,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "5000") int size) {
        return ApiResponse.ok(storeService.list(collection, page, size));
    }

    @GetMapping("/{collection}/{id}")
    public ApiResponse<Map<String, Object>> get(@PathVariable String collection, @PathVariable String id) {
        return ApiResponse.ok(storeService.get(collection, id));
    }

    @PostMapping("/{collection}")
    public ApiResponse<Map<String, Object>> create(@PathVariable String collection, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(storeService.create(collection, body));
    }

    @PostMapping("/{collection}/batch")
    public ApiResponse<List<String>> batch(@PathVariable String collection, @RequestBody StoreBatchRequest request) {
        return ApiResponse.ok(storeService.batch(collection, request));
    }

    @PutMapping("/{collection}/{id}")
    public ApiResponse<Map<String, Object>> save(
            @PathVariable String collection, @PathVariable String id, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(storeService.save(collection, id, body));
    }

    @DeleteMapping("/{collection}/{id}")
    public ApiResponse<Void> delete(@PathVariable String collection, @PathVariable String id) {
        storeService.delete(collection, id);
        return ApiResponse.ok(null);
    }
}
