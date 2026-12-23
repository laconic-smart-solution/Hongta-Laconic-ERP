package com.laconic.hongta.phase2.debt;

import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.store.service.StoreService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/debt-followups")
public class DebtFollowupController {

    private final StoreService store;
    private final AccessGuard access;

    public DebtFollowupController(StoreService store, AccessGuard access) {
        this.store = store;
        this.access = access;
    }

    @GetMapping("/alerts")
    public ApiResponse<List<Map<String, Object>>> alerts(@RequestParam(required = false) String today) {
        access.requirePage("list");
        String day = today == null || today.isBlank()
                ? DebtFollowupSupport.debtBangkokDay(Instant.now())
                : today;
        PageResponse<Map<String, Object>> page = store.list("job-extras", 1, 20000);
        List<Map<String, Object>> orders = new ArrayList<>();
        for (Map<String, Object> doc : page.items()) {
            if (doc.get("debtNextDate") != null) {
                orders.add(doc);
            }
        }
        // Also scan projects store for legacy docs carrying debt fields.
        PageResponse<Map<String, Object>> projects = store.list("projects", 1, 20000);
        for (Map<String, Object> doc : projects.items()) {
            if (doc.get("debtNextDate") != null) {
                orders.add(doc);
            }
        }
        return ApiResponse.ok(DebtFollowupSupport.debtFollowupAlerts(orders, day));
    }
}
