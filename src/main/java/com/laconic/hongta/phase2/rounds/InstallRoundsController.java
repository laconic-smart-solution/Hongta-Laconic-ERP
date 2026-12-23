package com.laconic.hongta.phase2.rounds;

import com.laconic.hongta.common.ApiResponse;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/install-rounds")
public class InstallRoundsController {

    private final InstallRoundsService service;

    public InstallRoundsController(InstallRoundsService service) {
        this.service = service;
    }

    @GetMapping("/timeline")
    public ApiResponse<List<Map<String, Object>>> timeline(@PathVariable long projectId) {
        return ApiResponse.ok(service.timeline(projectId));
    }

    @GetMapping("/purchasing-queues")
    public ApiResponse<Map<String, Object>> queues(@PathVariable long projectId) {
        return ApiResponse.ok(service.purchasingQueues(projectId));
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> upsert(
            @PathVariable long projectId, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.upsertRound(projectId, body));
    }

    @PutMapping("/{roundId}/status")
    public ApiResponse<Map<String, Object>> status(
            @PathVariable long projectId,
            @PathVariable String roundId,
            @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.setRoundStatus(projectId, roundId, body));
    }
}
