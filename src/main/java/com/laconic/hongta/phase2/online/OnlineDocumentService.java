package com.laconic.hongta.phase2.online;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.store.service.StoreService;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OnlineDocumentService {

    private static final String SETTINGS = "settings";
    private static final String DOC_KEY = "online-documents";
    private static final ZoneId BANGKOK = ZoneId.of("Asia/Bangkok");

    private final StoreService store;
    private final AccessGuard access;
    private final ActivityService activity;

    public OnlineDocumentService(StoreService store, AccessGuard access, ActivityService activity) {
        this.store = store;
        this.access = access;
        this.activity = activity;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSettings() {
        access.current();
        try {
            return store.get(SETTINGS, DOC_KEY);
        } catch (NotFoundException ex) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("id", DOC_KEY);
            empty.put("QT", Map.of("prefix", "QT69", "from", "2026-01-01", "to", "2026-12-31", "last", 0));
            empty.put("SO", Map.of("prefix", "SO69", "from", "2026-01-01", "to", "2026-12-31", "last", 0));
            return empty;
        }
    }

    @Transactional
    public Map<String, Object> saveSettings(Map<String, Object> body) {
        access.requireCap("managePerms");
        Map<String, Object> next = new LinkedHashMap<>(body == null ? Map.of() : body);
        if (next.get("QT") instanceof Map<?, ?> qt) {
            OnlineDocumentSupport.validateNumberConfig("QT", cast(qt));
        }
        if (next.get("SO") instanceof Map<?, ?> so) {
            OnlineDocumentSupport.validateNumberConfig("SO", cast(so));
        }
        next.put("id", DOC_KEY);
        Map<String, Object> saved = store.save(SETTINGS, DOC_KEY, next);
        activity.record("online-doc-settings", "settings", DOC_KEY, "update");
        return saved;
    }

    @Transactional
    public Map<String, Object> allocate(String kind) {
        access.requireCap("edit");
        if (!("QT".equals(kind) || "SO".equals(kind))) {
            throw new BusinessException("kind must be QT or SO");
        }
        Map<String, Object> settings = new LinkedHashMap<>(getSettings());
        Map<String, Object> cfg = cast(settings.get(kind) instanceof Map<?, ?> m ? m : null);
        if (cfg.isEmpty()) {
            cfg.put("prefix", "QT".equals(kind) ? "QT69" : "SO69");
            cfg.put("from", "2026-01-01");
            cfg.put("to", "2026-12-31");
            cfg.put("last", 0);
        }
        String today = LocalDate.now(BANGKOK).toString();
        int counter = intVal(cfg.get("allocated"));
        Map<String, Object> nextNum = OnlineDocumentSupport.nextDocumentNumber(kind, cfg, counter, today);
        int sequence = ((Number) nextNum.get("sequence")).intValue();
        int previousLast = intVal(cfg.get("last"));
        if (sequence <= previousLast) {
            throw new BusinessException("Anti-rewind: sequence must advance");
        }
        cfg.put("last", sequence);
        cfg.put("allocated", sequence);
        settings.put(kind, cfg);
        settings.put("id", DOC_KEY);
        store.save(SETTINGS, DOC_KEY, settings);
        activity.record("online-doc-allocate", kind, String.valueOf(nextNum.get("number")), today);
        Map<String, Object> out = new LinkedHashMap<>(nextNum);
        out.put("kind", kind);
        out.put("date", today);
        return out;
    }

    private static Map<String, Object> cast(Map<?, ?> map) {
        Map<String, Object> out = new LinkedHashMap<>();
        if (map == null) {
            return out;
        }
        for (Map.Entry<?, ?> e : map.entrySet()) {
            out.put(String.valueOf(e.getKey()), e.getValue());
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
