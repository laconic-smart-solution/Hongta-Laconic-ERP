package com.laconic.hongta.phase2.variation;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.phase2.JobExtrasFacade;
import com.laconic.hongta.project.model.Project;
import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import com.laconic.hongta.project.repository.ProjectRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VariationSoService {

    private final JobExtrasFacade extras;
    private final ProjectRepository projects;
    private final AccessGuard access;
    private final ActivityService activity;

    public VariationSoService(
            JobExtrasFacade extras, ProjectRepository projects, AccessGuard access, ActivityService activity) {
        this.extras = extras;
        this.projects = projects;
        this.access = access;
        this.activity = activity;
    }

    @Transactional
    public Map<String, Object> createDraft(long projectId, Map<String, Object> request) {
        Project project = require(projectId);
        access.requireCap("edit");
        JobExtrasFacade.Bundle bundle = extras.load(projectId);
        Map<String, Object> body = new LinkedHashMap<>(bundle.body());
        body.putIfAbsent("orderType", project.orderType());
        body.putIfAbsent("status", project.projectStatus());

        List<?> pdfRows = PrintRerouteSupport.asList(request.get("rows"));
        @SuppressWarnings("unchecked")
        List<Integer> selected = (List<Integer>) request.getOrDefault("selected", List.of());
        List<Map<String, Object>> addedItems = VariationSoSupport.selectVariationRows(pdfRows, selected);

        Map<String, Object> variation = new LinkedHashMap<>();
        variation.put("id", "sov-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10));
        variation.put("sign", request.getOrDefault("sign", 1));
        variation.put("desc", String.valueOf(request.getOrDefault("desc", "SO variation")).trim());
        variation.put("amount", request.getOrDefault("amount", 0));
        variation.put("addedItems", addedItems);
        variation.put("soSource", request.getOrDefault("soSource", Map.of()));
        variation.put("status", "pending");
        variation.put("createdAt", Instant.now().toString());
        variation.put("createdBy", access.current().email());

        List<Object> list = new ArrayList<>(PrintRerouteSupport.asList(body.get("soVariations")));
        list.add(variation);
        body.put("soVariations", list);
        Map<String, Object> saved = extras.save(new JobExtrasFacade.Bundle(bundle.collection(), bundle.docKey(), body));
        activity.record("so-variation-draft", "project", Long.toString(projectId), String.valueOf(variation.get("id")));
        return saved;
    }

    @Transactional
    public Map<String, Object> approveAndRelease(long projectId, String variationId) {
        require(projectId);
        access.requireCap("edit");
        JobExtrasFacade.Bundle bundle = extras.load(projectId);
        Map<String, Object> body = new LinkedHashMap<>(bundle.body());
        List<Object> list = new ArrayList<>(PrintRerouteSupport.asList(body.get("soVariations")));
        int index = -1;
        Map<String, Object> variation = null;
        for (int i = 0; i < list.size(); i++) {
            Map<String, Object> row = PrintRerouteSupport.asMap(list.get(i));
            if (variationId.equals(String.valueOf(row.get("id")))) {
                index = i;
                variation = new LinkedHashMap<>(row);
                break;
            }
        }
        if (variation == null) {
            throw new NotFoundException("Variation not found");
        }
        if ("approved".equals(variation.get("status")) && variation.get("productionReleasedAt") != null) {
            throw new BusinessException("Variation already released");
        }
        String by = access.current().email();
        String at = Instant.now().toString();
        variation.put("status", "approved");
        variation.put("approvedAt", at);
        variation.put("approvedBy", by);
        Map<String, Object> patch = VariationSoSupport.variationProductionPatch(body, variation, by, at);
        list.set(index, variation);
        body.put("soVariations", list);
        body.putAll(patch);
        Map<String, Object> saved = extras.save(new JobExtrasFacade.Bundle(bundle.collection(), bundle.docKey(), body));
        activity.record("so-variation-release", "project", Long.toString(projectId), variationId);
        return saved;
    }

    private Project require(long projectId) {
        return projects.findById(projectId).orElseThrow(() -> new NotFoundException("Project not found"));
    }
}
