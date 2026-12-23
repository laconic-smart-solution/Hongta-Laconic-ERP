package com.laconic.hongta.phase2.damage;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.BusinessException;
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
public class DamageOrderService {

    private static final String DAMAGE_ORDERS = "damageOrders";

    private final StoreService store;
    private final JobExtrasFacade extras;
    private final ProjectRepository projects;
    private final AccessGuard access;
    private final ActivityService activity;

    public DamageOrderService(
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

    @Transactional
    public Map<String, Object> create(Map<String, Object> request) {
        access.requireCap("edit");
        String type = String.valueOf(request.getOrDefault("type", "")).trim().toUpperCase();
        if (!("A".equals(type) || "B".equals(type))) {
            throw new BusinessException("เลือกประเภท A หรือ B");
        }
        int seq = nextSequence(type);
        String number = DamageOrderSupport.damageNumber(type, DamageOrderSupport.damageYear(), seq);
        Map<String, Object> order = new LinkedHashMap<>(request);
        order.put("id", number);
        order.put("number", number);
        order.put("type", type);
        order.put("status", "draft");
        order.put("createdAt", Instant.now().toString());
        order.put("createdBy", access.current().email());
        Map<String, Object> saved = store.save(DAMAGE_ORDERS, number, order);
        activity.record("damage-create", "damage", number, type);
        return saved;
    }

    @Transactional
    public Map<String, Object> applySdDeduction(long sdProjectId, Map<String, Object> request) {
        access.requireCap("editAmount");
        projects.findById(sdProjectId).orElseThrow(() -> new NotFoundException("SD project not found"));
        long sourceId = Long.parseLong(String.valueOf(request.get("sourceProjectId")));
        projects.findById(sourceId).orElseThrow(() -> new NotFoundException("Source project not found"));

        JobExtrasFacade.Bundle sdBundle = extras.load(sdProjectId);
        JobExtrasFacade.Bundle sourceBundle = extras.load(sourceId);
        Map<String, Object> sd = new LinkedHashMap<>(sdBundle.body());
        Map<String, Object> source = new LinkedHashMap<>(sourceBundle.body());
        sd.putIfAbsent("orderType", "SD");
        source.putIfAbsent("docNumber", request.getOrDefault("sourceDocNumber", ""));

        String assignmentId = String.valueOf(request.get("assignmentId"));
        List<?> rows = PrintRerouteSupport.asList(source.get("installAssignments"));
        Map<String, Object> assignment = DamageOrderSupport.validateSdDeduction(sd, source, rows, assignmentId);

        long approvedCents = longVal(request.getOrDefault("approvedCents", sd.get("dmgDeductCents")));
        long appliedCents = longVal(sd.getOrDefault("dmgAppliedCents", 0));
        Map<String, Object> plan = DamageOrderSupport.deductionPlan(
                approvedCents, appliedCents, withAvailable(assignment), false);

        long apply = ((Number) plan.get("applyCents")).longValue();
        List<Object> nextRows = new ArrayList<>();
        for (Object row : rows) {
            Map<String, Object> a = new LinkedHashMap<>(PrintRerouteSupport.asMap(row));
            if (assignmentId.equals(String.valueOf(a.get("id")))) {
                double amount = dbl(a.get("amount"));
                double deductBaht = apply / 100.0;
                a.put("amount", Math.max(0, amount - deductBaht));
                a.put("damageDeductCents", apply);
                a.put("damageSdId", sdProjectId);
            }
            nextRows.add(a);
        }
        source.put("installAssignments", nextRows);
        extras.save(new JobExtrasFacade.Bundle(sourceBundle.collection(), sourceBundle.docKey(), source));

        sd.put("dmgAppliedCents", appliedCents + apply);
        sd.put("dmgDeductDone", ((Number) plan.get("remainingCents")).longValue() <= 0);
        sd.put("dmgDeductAt", Instant.now().toString());
        sd.put("dmgDeductBy", access.current().email());
        Map<String, Object> savedSd = extras.save(new JobExtrasFacade.Bundle(sdBundle.collection(), sdBundle.docKey(), sd));
        activity.record("damage-sd-deduct", "project", Long.toString(sdProjectId), assignmentId);
        Map<String, Object> out = new LinkedHashMap<>(plan);
        out.put("sd", savedSd);
        return out;
    }

    private Map<String, Object> withAvailable(Map<String, Object> assignment) {
        Map<String, Object> copy = new LinkedHashMap<>(assignment);
        if (!copy.containsKey("availableCents")) {
            copy.put("availableCents", Math.round(dbl(assignment.get("amount")) * 100));
        }
        return copy;
    }

    private int nextSequence(String type) {
        try {
            var page = store.list(DAMAGE_ORDERS, 1, 20000);
            int max = 0;
            String year = DamageOrderSupport.damageYear();
            for (Map<String, Object> row : page.items()) {
                String id = String.valueOf(row.getOrDefault("id", ""));
                if (id.startsWith(type + year + "-")) {
                    String tail = id.substring((type + year + "-").length());
                    try {
                        max = Math.max(max, Integer.parseInt(tail));
                    } catch (Exception ignored) {
                        // skip
                    }
                }
            }
            return max + 1;
        } catch (Exception ex) {
            return 1;
        }
    }

    private static long longVal(Object value) {
        try {
            return Long.parseLong(String.valueOf(value));
        } catch (Exception ex) {
            return 0;
        }
    }

    private static double dbl(Object value) {
        try {
            return Double.parseDouble(String.valueOf(value));
        } catch (Exception ex) {
            return 0;
        }
    }
}
