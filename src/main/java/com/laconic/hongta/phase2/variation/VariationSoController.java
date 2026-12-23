package com.laconic.hongta.phase2.variation;

import com.laconic.hongta.common.ApiResponse;
import java.util.Map;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/so-variations")
public class VariationSoController {

    private final VariationSoService service;

    public VariationSoController(VariationSoService service) {
        this.service = service;
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> create(
            @PathVariable long projectId, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.createDraft(projectId, body));
    }

    @PostMapping("/{variationId}/approve-release")
    public ApiResponse<Map<String, Object>> approveRelease(
            @PathVariable long projectId, @PathVariable String variationId) {
        return ApiResponse.ok(service.approveAndRelease(projectId, variationId));
    }
}
