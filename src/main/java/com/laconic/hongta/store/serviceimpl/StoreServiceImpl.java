package com.laconic.hongta.store.serviceimpl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.store.dto.request.StoreBatchRequest;
import com.laconic.hongta.store.model.ProjectScalars;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import com.laconic.hongta.store.service.StoreService;
import com.laconic.hongta.store.validation.StoreValidator;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StoreServiceImpl implements StoreService {

    private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {
    };

    private final StoreRepository store;
    private final StoreValidator validator;
    private final AccessGuard access;
    private final ObjectMapper json;

    public StoreServiceImpl(StoreRepository store, StoreValidator validator, AccessGuard access, ObjectMapper json) {
        this.store = store;
        this.validator = validator;
        this.access = access;
        this.json = json;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<Map<String, Object>> list(String collection, int page, int size) {
        validator.requireCollection(collection);
        access.current();
        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), 20000);
        List<Map<String, Object>> items = store.list(collection, safePage, safeSize).stream().map(this::read).toList();
        return new PageResponse<>(items, store.count(collection), safePage, safeSize);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> get(String collection, String id) {
        validator.requireCollection(collection);
        access.current();
        return read(store.find(collection, id).orElseThrow(() -> new NotFoundException("Document not found")));
    }

    @Override
    @Transactional
    public Map<String, Object> create(String collection, Map<String, Object> body) {
        validator.requireCollection(collection);
        String id = store.nextKey(collection);
        return save(collection, id, body == null ? Map.of() : body);
    }

    @Override
    @Transactional
    public Map<String, Object> save(String collection, String id, Map<String, Object> body) {
        validator.requireCollection(collection);
        return writeDocument(collection, id, body, access.current().email());
    }

    @Override
    @Transactional
    public Map<String, Object> importDocument(String collection, String id, Map<String, Object> body) {
        validator.requireCollection(collection);
        return writeDocument(collection, id, body, "import");
    }

    private Map<String, Object> writeDocument(String collection, String id, Map<String, Object> body, String actor) {
        Map<String, Object> data = body == null ? new LinkedHashMap<>() : new LinkedHashMap<>(body);
        data.put("id", id);
        store.save(collection, id, write(data), actor);
        if ("projects".equals(collection)) {
            store.syncProject(scalars(store.projectIdFor(id), data, actor, id));
        }
        data.put("id", id);
        return data;
    }

    @Override
    @Transactional
    public void delete(String collection, String id) {
        validator.requireCollection(collection);
        String actor = access.current().email();
        store.delete(collection, id);
        if ("projects".equals(collection)) {
            store.markProjectDeleted(id, actor);
        }
    }

    @Override
    @Transactional
    public List<String> batch(String collection, StoreBatchRequest request) {
        validator.requireCollection(collection);
        List<String> ids = new ArrayList<>();
        if (request == null || request.items() == null) {
            return ids;
        }
        for (StoreBatchRequest.Item item : request.items()) {
            if (item == null) {
                continue;
            }
            if (item.delete() && item.id() != null) {
                delete(collection, item.id());
                ids.add(item.id());
            } else if (item.id() == null || item.id().isBlank()) {
                ids.add(String.valueOf(create(collection, item.data()).get("id")));
            } else {
                save(collection, item.id(), item.data());
                ids.add(item.id());
            }
        }
        return ids;
    }

    private Map<String, Object> read(StoredDoc doc) {
        Map<String, Object> data = new LinkedHashMap<>();
        if (doc.body() != null && !doc.body().isBlank()) {
            try {
                Map<String, Object> parsed = json.readValue(doc.body(), MAP);
                if (parsed != null) {
                    data.putAll(parsed);
                }
            } catch (Exception ignored) {
                data.put("_raw", doc.body());
            }
        }
        data.put("id", doc.docKey());
        return data;
    }

    private String write(Map<String, Object> data) {
        try {
            return json.writeValueAsString(data);
        } catch (Exception exception) {
            throw new IllegalArgumentException("Document is not JSON");
        }
    }

    private ProjectScalars scalars(long id, Map<String, Object> data, String actor, String docKey) {
        return new ProjectScalars(
                id, clip(text(data, "eoNo", "docNumber"), 80), clip(text(data, "orderType"), 20),
                number(data, "customerId"), clip(text(data, "customerCode"), 80), clip(text(data, "customerName", "customer"), 300),
                clip(text(data, "quotationRefNo", "qtNo"), 80), clip(text(data, "invoiceNo"), 80), clip(text(data, "billingNo"), 80),
                clip(text(data, "paymentCode"), 80), clip(text(data, "srNo"), 80), clip(text(data, "aiNo"), 80), clip(text(data, "capexNo"), 80),
                clip(text(data, "grNo"), 80), clip(text(data, "poNo"), 80), clip(text(data, "closeStatus"), 80), date(data, "closeDate"),
                clip(text(data, "closeBy"), 150), money(data, "balanceAmount"), money(data, "amount", "value"),
                money(data, "vatAmount"), money(data, "whtAmount"), money(data, "netAmount"),
                clip(text(data, "currentStage"), 20), clip(text(data, "projectStatus", "status"), 200), flag(data, "issueFlag"),
                clip(text(data, "issueNote"), 1000), flag(data, "pinFlag"), clip(text(data, "pinNote"), 500),
                clip(text(data, "ownerEmail", "createdByEmail"), 200), clip(text(data, "ownerName", "primaryOwner"), 200),
                date(data, "soDate", "startDate"), date(data, "ivDate"), clip(text(data, "installStatus"), 80),
                date(data, "installDate"), flag(data, "needSiteVisit"), flag(data, "poNeeded"), flag(data, "aiNeeded"),
                flag(data, "stepNeeded"), flag(data, "cmNeeded"), flag(data, "capexNeeded"), flag(data, "grNeeded"),
                flag(data, "billingNeeded"), flag(data, "srNeeded"), flag(data, "drNeeded"), flag(data, "sfNeeded"),
                flag(data, "sxNeeded"), clip(text(data, "cancelStatus"), 40), clip(text(data, "remark", "notes"), 2000), actor,
                clip(docKey, 200));
    }

    private static String clip(String value, int max) {
        if (value == null || value.length() <= max) {
            return value;
        }
        return value.substring(0, max);
    }

    private static String text(Map<String, Object> data, String... keys) {
        for (String key : keys) {
            Object value = data.get(key);
            if (value != null && !String.valueOf(value).isBlank()) {
                return String.valueOf(value).trim();
            }
        }
        return null;
    }

    private static Long number(Map<String, Object> data, String key) {
        Object value = data.get(key);
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value == null || String.valueOf(value).isBlank()) {
            return null;
        }
        try {
            return Long.parseLong(String.valueOf(value));
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private static BigDecimal money(Map<String, Object> data, String... keys) {
        for (String key : keys) {
            Object value = data.get(key);
            if (value instanceof Number number) {
                return BigDecimal.valueOf(number.doubleValue());
            }
            if (value != null && !String.valueOf(value).isBlank()) {
                try {
                    return new BigDecimal(String.valueOf(value).replace(",", ""));
                } catch (NumberFormatException ignored) {
                    return null;
                }
            }
        }
        return null;
    }

    private static LocalDate date(Map<String, Object> data, String... keys) {
        String value = text(data, keys);
        if (value == null || value.length() < 10) {
            return null;
        }
        try {
            return LocalDate.parse(value.substring(0, 10));
        } catch (Exception exception) {
            return null;
        }
    }

    private static String flag(Map<String, Object> data, String key) {
        Object value = data.get(key);
        if (value instanceof Boolean flag) {
            return flag ? "Y" : "N";
        }
        String text = value == null ? "" : String.valueOf(value);
        return "Y".equalsIgnoreCase(text) || "true".equalsIgnoreCase(text) ? "Y" : "N";
    }
}
