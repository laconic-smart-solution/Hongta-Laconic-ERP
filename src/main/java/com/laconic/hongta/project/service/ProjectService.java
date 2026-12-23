package com.laconic.hongta.project.service;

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
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public interface ProjectService {
    PageResponse<ProjectResponse> search(String query, String stage, String orderType, Long customerId, Integer yearNo, String status, boolean issuesOnly, int page, int size);
    ProjectResponse get(long projectId);
    ProjectResponse create(ProjectRequest request);
    ProjectResponse update(long projectId, ProjectRequest request);
    ProjectResponse saveStage(long projectId, StageRequest request);
    ProjectResponse close(long projectId, CloseRequest request);
    ProjectResponse cancel(long projectId, CancelRequest request);
    ProjectResponse pin(long projectId, PinRequest request);
    void delete(long projectId);
    List<StageCount> pipeline();
    List<OutstandingRow> outstanding(Integer yearNo, Long customerId);
    List<CommissionResponse> commission(LocalDate start, LocalDate end);
    List<ProjectResponse> capexGr();
    List<ProjectResponse> urgent();
    RrCounts rr();
    List<WorkPathResponse> workPath();
    Map<String, Object> printReroute(long projectId, String itemId, PrintRerouteRequest request);
    List<PrintReroutePendingResponse> printReroutePending();
}
