package com.laconic.hongta.phase2;

import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import com.laconic.hongta.store.service.StoreService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class JobExtrasFacade {

    public static final String JOB_EXTRAS = "job-extras";
    public static final String PROJECTS = "projects";

    private final StoreService store;

    public JobExtrasFacade(StoreService store) {
        this.store = store;
    }

    public Bundle load(long projectId) {
        String key = Long.toString(projectId);
        try {
            return new Bundle(JOB_EXTRAS, key, new LinkedHashMap<>(store.get(JOB_EXTRAS, key)));
        } catch (NotFoundException ignored) {
            // fall through
        }
        try {
            return new Bundle(PROJECTS, key, new LinkedHashMap<>(store.get(PROJECTS, key)));
        } catch (NotFoundException ignored) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("id", key);
            empty.put("qtItems", new ArrayList<>());
            empty.put("soVariations", new ArrayList<>());
            empty.put("installRounds", new ArrayList<>());
            return new Bundle(JOB_EXTRAS, key, empty);
        }
    }

    public Map<String, Object> save(Bundle bundle) {
        Map<String, Object> next = new LinkedHashMap<>(bundle.body());
        next.put("id", bundle.docKey());
        next.put("updatedAt", Instant.now().toString());
        return store.save(bundle.collection(), bundle.docKey(), next);
    }

    public List<Map<String, Object>> listQtItems(Map<String, Object> body) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object row : PrintRerouteSupport.asList(body.get("qtItems"))) {
            out.add(PrintRerouteSupport.asMap(row));
        }
        return out;
    }

    public record Bundle(String collection, String docKey, Map<String, Object> body) {
    }
}
