package com.laconic.hongta.phase2.online;

import com.laconic.hongta.common.ApiResponse;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/online-documents")
public class OnlineDocumentController {

    private final OnlineDocumentService service;

    public OnlineDocumentController(OnlineDocumentService service) {
        this.service = service;
    }

    @GetMapping("/settings")
    public ApiResponse<Map<String, Object>> settings() {
        return ApiResponse.ok(service.getSettings());
    }

    @PutMapping("/settings")
    public ApiResponse<Map<String, Object>> save(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.saveSettings(body));
    }

    @PostMapping("/allocate/{kind}")
    public ApiResponse<Map<String, Object>> allocate(@PathVariable String kind) {
        return ApiResponse.ok(service.allocate(kind.toUpperCase()));
    }
}
