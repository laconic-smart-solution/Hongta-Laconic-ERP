package com.laconic.hongta.phase2.accounting;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.store.service.StoreService;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountingService {

    private static final String INVOICES = "accountingInvoices";
    private static final String SETTLEMENTS = "accountingSettlements";

    private final StoreService store;
    private final AccessGuard access;
    private final ActivityService activity;

    public AccountingService(StoreService store, AccessGuard access, ActivityService activity) {
        this.store = store;
        this.access = access;
        this.activity = activity;
    }

    @Transactional
    public Map<String, Object> saveInvoice(Map<String, Object> body) {
        access.requireCap("editAmount");
        String id = String.valueOf(body.getOrDefault("id", "")).trim();
        if (id.isEmpty()) {
            id = "inv-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        }
        Map<String, Object> doc = new LinkedHashMap<>(body);
        doc.put("id", id);
        doc.put("updatedAt", Instant.now().toString());
        doc.put("updatedBy", access.current().email());
        Map<String, Object> saved = store.save(INVOICES, id, doc);
        activity.record("accounting-invoice", "invoice", id, "save");
        return saved;
    }

    @Transactional
    public Map<String, Object> saveSettlement(Map<String, Object> body) {
        access.requireCap("editAmount");
        String id = String.valueOf(body.getOrDefault("id", "")).trim();
        if (id.isEmpty()) {
            id = "set-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        }
        Map<String, Object> doc = new LinkedHashMap<>(body);
        doc.put("id", id);
        doc.put("updatedAt", Instant.now().toString());
        doc.put("updatedBy", access.current().email());
        Map<String, Object> saved = store.save(SETTLEMENTS, id, doc);
        activity.record("accounting-settlement", "settlement", id, "save");
        return saved;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getInvoice(String id) {
        access.requirePage("list");
        try {
            return store.get(INVOICES, id);
        } catch (NotFoundException ex) {
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSettlement(String id) {
        access.requirePage("list");
        return store.get(SETTLEMENTS, id);
    }
}
