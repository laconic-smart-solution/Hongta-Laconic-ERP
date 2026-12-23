package com.laconic.hongta.phase2.department;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.phase2.JobExtrasFacade;
import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import com.laconic.hongta.project.repository.ProjectRepository;
import com.laconic.hongta.store.service.StoreService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DepartmentWorkService {

    private static final String LAYOUTS = "departmentLayouts";
    private static final String WORK = "departmentWork";

    private final StoreService store;
    private final JobExtrasFacade extras;
    private final ProjectRepository projects;
    private final AccessGuard access;
    private final ActivityService activity;

    public DepartmentWorkService(
            StoreService store,
            JobExtrasFacade extras,
            ProjectRepository projects,
            AccessGuard access,
            ActivityService activity) {
        this.store = store;
        this.extras = extras;
        this.projects = projects;
        this.access = access;
        this.activity = activity;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLayout(String deptCode) {
        access.current();
        try {
            return store.get(LAYOUTS, deptCode);
        } catch (NotFoundException ex) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("id", deptCode);
            empty.put("deptCode", deptCode);
            empty.put("columns", List.of());
            empty.put("fields", List.of());
            return empty;
        }
    }

    @Transactional
    public Map<String, Object> saveLayout(String deptCode, Map<String, Object> body) {
        access.requireCap("managePerms");
        Map<String, Object> doc = new LinkedHashMap<>(body == null ? Map.of() : body);
        doc.put("id", deptCode);
        doc.put("deptCode", deptCode);
        doc.put("updatedAt", Instant.now().toString());
        doc.put("updatedBy", access.current().email());
        Map<String, Object> saved = store.save(LAYOUTS, deptCode, doc);
        activity.record("dept-layout", "department", deptCode, "save");
        return saved;
    }

    @Transactional
    public Map<String, Object> saveWork(String deptCode, String workId, Map<String, Object> body) {
        access.requireCap("edit");
        String id = workId == null || workId.isBlank() ? deptCode + "-" + Instant.now().toEpochMilli() : workId;
        Map<String, Object> doc = new LinkedHashMap<>(body == null ? Map.of() : body);
        doc.put("id", id);
        doc.put("deptCode", deptCode);
        doc.put("updatedAt", Instant.now().toString());
        doc.put("updatedBy", access.current().email());
        Map<String, Object> saved = store.save(WORK, id, doc);
        activity.record("dept-work", "department", id, deptCode);
        return saved;
    }

    /**
     * QC save that preserves qtItem gfx / extraSteps / prodSteps metadata (qc-production-recovery).
     */
    @Transactional
    public Map<String, Object> saveQc(long projectId, Map<String, Object> request) {
        access.requireCap("edit");
        projects.findById(projectId).orElseThrow(() -> new NotFoundException("Project not found"));
        JobExtrasFacade.Bundle bundle = extras.load(projectId);
        Map<String, Object> body = new LinkedHashMap<>(bundle.body());

        boolean passed = PrintRerouteSupport.truthy(request.get("qcPassed"));
        body.put("qcPassed", passed);
        body.put("qcPassedBy", passed ? access.current().email() : "");
        body.put("qcPassedAt", passed ? Instant.now().toString() : "");
        if (request.containsKey("prodNote")) {
            body.put("prodNote", request.get("prodNote"));
        }

        if (request.get("qtItems") instanceof List<?> incoming) {
            List<Object> existing = new ArrayList<>(PrintRerouteSupport.asList(body.get("qtItems")));
            List<Object> merged = new ArrayList<>();
            for (int i = 0; i < Math.max(existing.size(), incoming.size()); i++) {
                Map<String, Object> base = i < existing.size()
                        ? new LinkedHashMap<>(PrintRerouteSupport.asMap(existing.get(i)))
                        : new LinkedHashMap<>();
                if (i < incoming.size()) {
                    Map<String, Object> patch = PrintRerouteSupport.asMap(incoming.get(i));
                    // Preserve production metadata unless explicitly provided.
                    Object gfx = patch.containsKey("gfx") ? patch.get("gfx") : base.get("gfx");
                    Object extraSteps = patch.containsKey("extraSteps") ? patch.get("extraSteps") : base.get("extraSteps");
                    Object prodSteps = patch.containsKey("prodSteps") ? patch.get("prodSteps") : base.get("prodSteps");
                    Object printReroute = patch.containsKey("printReroute") ? patch.get("printReroute") : base.get("printReroute");
                    Object outsource = patch.containsKey("outsource") ? patch.get("outsource") : base.get("outsource");
                    base.putAll(patch);
                    if (gfx != null) {
                        base.put("gfx", gfx);
                    }
                    if (extraSteps != null) {
                        base.put("extraSteps", extraSteps);
                    }
                    if (prodSteps != null) {
                        base.put("prodSteps", prodSteps);
                    }
                    if (printReroute != null) {
                        base.put("printReroute", printReroute);
                    }
                    if (outsource != null) {
                        base.put("outsource", outsource);
                    }
                }
                merged.add(base);
            }
            body.put("qtItems", merged);
        }

        Map<String, Object> saved = extras.save(new JobExtrasFacade.Bundle(bundle.collection(), bundle.docKey(), body));
        activity.record("qc-save", "project", Long.toString(projectId), passed ? "pass" : "revoke");
        return saved;
    }
}
