package com.laconic.hongta.dashboard.serviceimpl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.laconic.hongta.dashboard.model.DashboardData;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Keeps the card rules' documents in memory and reads them again only after one of them changes. */
@Component
public class DashboardDataLoader {

    private static final List<String> COLLECTIONS =
            List.of("projects", "customers", "groups", "users", "creditNoteWait");

    private final StoreRepository store;
    private final ObjectMapper json;
    private DashboardData cached;

    public DashboardDataLoader(StoreRepository store, ObjectMapper json) {
        this.store = store;
        this.json = json;
    }

    public synchronized DashboardData load() {
        String version = store.version(COLLECTIONS);
        if (cached == null || !cached.version().equals(version)) {
            CollectionBundle projects = read("projects");
            cached = new DashboardData(
                    version,
                    projects.jsonArray(),
                    read("customers").jsonArray(),
                    read("groups").jsonArray(),
                    read("users").jsonArray(),
                    read("creditNoteWait").jsonArray(),
                    projects.byId());
        }
        return cached;
    }

    /** Force a fresh read from Oracle (used by startup warmup). */
    public synchronized DashboardData reload() {
        cached = null;
        return load();
    }

    private CollectionBundle read(String collection) {
        Map<String, ObjectNode> byId = new LinkedHashMap<>();
        StringBuilder array = new StringBuilder(256 * 1024).append('[');
        boolean first = true;
        for (StoredDoc doc : store.listAll(collection)) {
            if (doc.body() == null || doc.body().isBlank()) {
                continue;
            }
            try {
                JsonNode node = json.readTree(doc.body());
                if (!(node instanceof ObjectNode object)) {
                    continue;
                }
                object.put("id", doc.docKey());
                byId.put(doc.docKey(), object);
                if (!first) {
                    array.append(',');
                }
                first = false;
                array.append(object.toString());
            } catch (Exception ignored) {
                // Unreadable body.
            }
        }
        array.append(']');
        return new CollectionBundle(byId, array.toString());
    }

    private record CollectionBundle(Map<String, ObjectNode> byId, String jsonArray) {
    }
}
