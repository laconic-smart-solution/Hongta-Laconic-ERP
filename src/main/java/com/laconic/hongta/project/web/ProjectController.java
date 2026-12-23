package com.laconic.hongta.project.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.project.dto.request.CancelRequest;
import com.laconic.hongta.project.dto.request.CloseRequest;
import com.laconic.hongta.project.dto.request.PinRequest;
import com.laconic.hongta.project.dto.request.PrintRerouteRequest;
import com.laconic.hongta.project.dto.request.ProjectRequest;
import com.laconic.hongta.project.dto.request.StageRequest;
import com.laconic.hongta.project.dto.response.CommissionResponse;
import com.laconic.hongta.project.dto.response.PrintReroutePendingResponse;
import com.laconic.hongta.project.dto.response.ProjectResponse;
import com.laconic.hongta.project.dto.response.WorkPathResponse;
import com.laconic.hongta.project.model.OutstandingRow;
import com.laconic.hongta.project.model.RrCounts;
import com.laconic.hongta.project.model.StageCount;
import com.laconic.hongta.project.service.ProjectService;
import jakarta.validation.Valid;
import java.time.LocalDate;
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
@RequestMapping("/api/v1/projects")
public class ProjectController {
    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    public ApiResponse<PageResponse<ProjectResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String stage,
            @RequestParam(required = false) String orderType,
            @RequestParam(required = false) Long customerId,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "false") boolean issues,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(projectService.search(q, stage, orderType, customerId, year, status, issues, page, size));
    }

    @GetMapping("/pipeline")
    public ApiResponse<List<StageCount>> pipeline() { return ApiResponse.ok(projectService.pipeline()); }

    @GetMapping("/outstanding")
    public ApiResponse<List<OutstandingRow>> outstanding(@RequestParam(required = false) Integer year, @RequestParam(required = false) Long customerId) {
        return ApiResponse.ok(projectService.outstanding(year, customerId));
    }

    @GetMapping("/commission")
    public ApiResponse<List<CommissionResponse>> commission(@RequestParam(required = false) LocalDate start, @RequestParam(required = false) LocalDate end) {
        return ApiResponse.ok(projectService.commission(start, end));
    }

    @GetMapping("/capex-gr")
    public ApiResponse<List<ProjectResponse>> capex() { return ApiResponse.ok(projectService.capexGr()); }

    @GetMapping("/urgent")
    public ApiResponse<List<ProjectResponse>> urgent() { return ApiResponse.ok(projectService.urgent()); }

    @GetMapping("/rr-qt-iv")
    public ApiResponse<RrCounts> rr() { return ApiResponse.ok(projectService.rr()); }

    @GetMapping("/work-path")
    public ApiResponse<List<WorkPathResponse>> workPath() { return ApiResponse.ok(projectService.workPath()); }

    @GetMapping("/print-reroute-pending")
    public ApiResponse<List<PrintReroutePendingResponse>> printReroutePending() {
        return ApiResponse.ok(projectService.printReroutePending());
    }

    @GetMapping("/{id}")
    public ApiResponse<ProjectResponse> get(@PathVariable long id) { return ApiResponse.ok(projectService.get(id)); }

    @PostMapping("/{id}/qt-items/{itemId}/print-reroute")
    public ApiResponse<Map<String, Object>> printReroute(
            @PathVariable long id,
            @PathVariable String itemId,
            @Valid @RequestBody PrintRerouteRequest request) {
        return ApiResponse.ok(projectService.printReroute(id, itemId, request));
    }

    @PostMapping
    public ApiResponse<ProjectResponse> create(@RequestBody ProjectRequest request) { return ApiResponse.ok(projectService.create(request)); }

    @PutMapping("/{id}")
    public ApiResponse<ProjectResponse> update(@PathVariable long id, @RequestBody ProjectRequest request) { return ApiResponse.ok(projectService.update(id, request)); }

    @PostMapping("/{id}/stage")
    public ApiResponse<ProjectResponse> stage(@PathVariable long id, @Valid @RequestBody StageRequest request) { return ApiResponse.ok(projectService.saveStage(id, request)); }

    @PostMapping("/{id}/close")
    public ApiResponse<ProjectResponse> close(@PathVariable long id, @Valid @RequestBody CloseRequest request) { return ApiResponse.ok(projectService.close(id, request)); }

    @PostMapping("/{id}/cancel")
    public ApiResponse<ProjectResponse> cancel(@PathVariable long id, @Valid @RequestBody CancelRequest request) { return ApiResponse.ok(projectService.cancel(id, request)); }

    @PostMapping("/{id}/pin")
    public ApiResponse<ProjectResponse> pin(@PathVariable long id, @Valid @RequestBody PinRequest request) { return ApiResponse.ok(projectService.pin(id, request)); }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable long id) {
        projectService.delete(id);
        return ApiResponse.ok(null);
    }
}
