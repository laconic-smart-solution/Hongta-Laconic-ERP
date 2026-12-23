package com.laconic.hongta.phase2.erp;

import com.laconic.hongta.common.ApiResponse;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/erp-codes")
public class ErpCodeController {

    private final ErpCodeService service;

    public ErpCodeController(ErpCodeService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> registry() {
        return ApiResponse.ok(service.registry());
    }

    @PostMapping("/{kind}/allocate")
    public ApiResponse<Map<String, Object>> allocate(
            @PathVariable String kind, @RequestBody(required = false) Map<String, Object> body) {
        return ApiResponse.ok(service.allocate(kind, body));
    }

    @PostMapping("/{kind}/reserve/{code}")
    public ApiResponse<Map<String, Object>> reserve(
            @PathVariable String kind,
            @PathVariable String code,
            @RequestBody(required = false) Map<String, Object> body) {
        return ApiResponse.ok(service.reserve(kind, code, body));
    }
}
