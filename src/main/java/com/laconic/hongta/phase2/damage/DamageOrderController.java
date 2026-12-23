package com.laconic.hongta.phase2.damage;

import com.laconic.hongta.common.ApiResponse;
import java.util.Map;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/damage-orders")
public class DamageOrderController {

    private final DamageOrderService service;

    public DamageOrderController(DamageOrderService service) {
        this.service = service;
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> create(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.create(body));
    }

    @PostMapping("/sd/{sdProjectId}/deduct")
    public ApiResponse<Map<String, Object>> deduct(
            @PathVariable long sdProjectId, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.applySdDeduction(sdProjectId, body));
    }
}
