package com.laconic.hongta.project.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.project.model.OutstandingRow;
import com.laconic.hongta.project.model.Project;
import com.laconic.hongta.project.model.ProjectStage;
import com.laconic.hongta.project.model.RrCounts;
import com.laconic.hongta.project.model.StageCount;
import com.laconic.hongta.project.model.WorkPathRow;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ProjectRepository {
    PageResult<Project> search(String query, String stage, String orderType, Long customerId, Integer yearNo, String status, String issueOnly, int page, int size);
    Optional<Project> findById(long projectId);
    long insert(Project row, String actor);
    void update(Project row, String actor);
    void saveStage(long projectId, String stageCode, String statusCode, String statusNote, String assignee, String actor);
    List<ProjectStage> stages(long projectId);
    void close(long projectId, String closeStatus, LocalDate closeDate, String actor);
    void cancel(long projectId, String cancelStatus, String actor);
    void pin(long projectId, String pinFlag, String pinNote, String actor);
    void softDelete(long projectId, String actor);
    List<StageCount> pipeline();
    List<OutstandingRow> outstanding(Integer yearNo, Long customerId);
    List<Project> commission(LocalDate start, LocalDate end, String ownerEmail);
    List<Project> capexGr();
    List<Project> urgent(int warnDays);
    RrCounts rr();
    List<WorkPathRow> workPath();
    void syncOrderClose(Long orderId, String closeStatus, LocalDate closeDate, String actor);
}
