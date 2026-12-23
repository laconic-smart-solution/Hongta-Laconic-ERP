package com.laconic.hongta.phase2.erp;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.store.service.StoreService;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ErpCodeService {

    private static final String COLLECTION = "settings";
    private static final String DOC = "erp-codes";

    private final StoreService store;
    private final AccessGuard access;
    private final ActivityService activity;

    public ErpCodeService(StoreService store, AccessGuard access, ActivityService activity) {
        this.store = store;
        this.access = access;
        this.activity = activity;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> registry() {
        access.current();
        try {
            return store.get(COLLECTION, DOC);
        } catch (NotFoundException ex) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("id", DOC);
            empty.put("material", Map.of());
            empty.put("fg", Map.of());
            empty.put("customer", Map.of());
            empty.put("subcontractor", Map.of());
            empty.put("seq", Map.of("fg", 0, "customer", 0, "subcontractor", 0));
            return empty;
        }
    }

    @Transactional
    public Map<String, Object> allocate(String kind, Map<String, Object> body) {
        access.requireCap("edit");
        Map<String, Object> reg = new LinkedHashMap<>(registry());
        Map<String, Object> seqMap = reg.get("seq") instanceof Map<?, ?> m ? castMap(m) : new LinkedHashMap<>();
        int next = intVal(seqMap.get(kind)) + 1;
        String code = ErpCodeSupport.generate(kind, body == null ? Map.of() : body, next);
        Set<String> existing = collectCodes(reg, kind);
        ErpCodeSupport.requireUnique(code, existing);
        ErpCodeSupport.validateKind(kind, code);

        Map<String, Object> bucket = reg.get(kind) instanceof Map<?, ?> b ? castMap(b) : new LinkedHashMap<>();
        Map<String, Object> entry = new LinkedHashMap<>(body == null ? Map.of() : body);
        entry.put("code", code);
        entry.put("kind", kind);
        bucket.put(code, entry);
        reg.put(kind, bucket);
        if (!"material".equals(kind)) {
            seqMap.put(kind, next);
            reg.put("seq", seqMap);
        }
        reg.put("id", DOC);
        Map<String, Object> saved = store.save(COLLECTION, DOC, reg);
        activity.record("erp-allocate", kind, code, "allocate");
        return Map.of("code", code, "registry", saved);
    }

    @Transactional
    public Map<String, Object> reserve(String kind, String code, Map<String, Object> meta) {
        access.requireCap("edit");
        ErpCodeSupport.validateKind(kind, code);
        Map<String, Object> reg = new LinkedHashMap<>(registry());
        Set<String> existing = collectCodes(reg, kind);
        String normalized = ErpCodeSupport.normalize(code);
        ErpCodeSupport.requireUnique(normalized, existing);
        Map<String, Object> bucket = reg.get(kind) instanceof Map<?, ?> b ? castMap(b) : new LinkedHashMap<>();
        Map<String, Object> entry = new LinkedHashMap<>(meta == null ? Map.of() : meta);
        entry.put("code", normalized);
        entry.put("kind", kind);
        bucket.put(normalized, entry);
        reg.put(kind, bucket);
        reg.put("id", DOC);
        Map<String, Object> saved = store.save(COLLECTION, DOC, reg);
        activity.record("erp-reserve", kind, normalized, "reserve");
        return Map.of("code", normalized, "registry", saved);
    }

    @SuppressWarnings("unchecked")
    private Set<String> collectCodes(Map<String, Object> reg, String kind) {
        Set<String> out = new HashSet<>();
        Object bucket = reg.get(kind);
        if (bucket instanceof Map<?, ?> map) {
            for (Object key : map.keySet()) {
                out.add(ErpCodeSupport.normalize(String.valueOf(key)));
            }
        }
        return out;
    }

    private static Map<String, Object> castMap(Map<?, ?> map) {
        Map<String, Object> out = new LinkedHashMap<>();
        if (map != null) {
            for (Map.Entry<?, ?> e : map.entrySet()) {
                out.put(String.valueOf(e.getKey()), e.getValue());
            }
        }
        return out;
    }

    private static int intVal(Object value) {
        try {
            return Integer.parseInt(String.valueOf(value));
        } catch (Exception ex) {
            return 0;
        }
    }
}
