package com.laconic.hongta.phase2.department;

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
@RequestMapping("/api/v1")
public class DepartmentWorkController {

    private final DepartmentWorkService service;

    public DepartmentWorkController(DepartmentWorkService service) {
        this.service = service;
    }

    @GetMapping("/departments/{deptCode}/layout")
    public ApiResponse<Map<String, Object>> layout(@PathVariable String deptCode) {
        return ApiResponse.ok(service.getLayout(deptCode));
    }

    @PutMapping("/departments/{deptCode}/layout")
    public ApiResponse<Map<String, Object>> saveLayout(
            @PathVariable String deptCode, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.saveLayout(deptCode, body));
    }

    @PutMapping("/departments/{deptCode}/work/{workId}")
    public ApiResponse<Map<String, Object>> saveWork(
            @PathVariable String deptCode,
            @PathVariable String workId,
            @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.saveWork(deptCode, workId, body));
    }

    @PostMapping("/projects/{projectId}/qc")
    public ApiResponse<Map<String, Object>> saveQc(
            @PathVariable long projectId, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.saveQc(projectId, body));
    }
}
