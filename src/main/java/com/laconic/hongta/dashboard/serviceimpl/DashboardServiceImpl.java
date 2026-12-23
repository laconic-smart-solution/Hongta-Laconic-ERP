package com.laconic.hongta.dashboard.serviceimpl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.laconic.hongta.auth.dto.response.MeResponse;
import com.laconic.hongta.auth.service.AuthService;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.dashboard.engine.CardEngine;
import com.laconic.hongta.dashboard.model.DashboardData;
import com.laconic.hongta.dashboard.model.DashboardFilter;
import com.laconic.hongta.dashboard.service.DashboardService;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardServiceImpl implements DashboardService {

    private static final int CACHE_SIZE = 64;
    /** Some rules count days since a timestamp, so a result is not kept forever even if nothing changes. */
    private static final long CACHE_MILLIS = 15 * 60 * 1000L;
    private static final int MAX_PAGE = 20000;
    /** Same two accounts the web and old client allow to switch department views. */
    private static final Set<String> VIEW_SWITCHERS = Set.of("thanapornxie@gmail.com", "paul.bkk.hd@gmail.com");

    private record Result(long createdAt, DashboardData data, JsonNode cards) {
    }

    private final AuthService auth;
    private final StoreRepository store;
    private final DashboardDataLoader loader;
    private final CardEngine engine;
    private final ObjectMapper json;
    private final Map<String, Result> cache = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Result> eldest) {
            return size() > CACHE_SIZE;
        }
    };
    /** Same filter/user hitting /summary together shares one engine run. */
    private final ConcurrentHashMap<String, CompletableFuture<Result>> inflight = new ConcurrentHashMap<>();

    public DashboardServiceImpl(AuthService auth, StoreRepository store, DashboardDataLoader loader,
                                CardEngine engine, ObjectMapper json) {
        this.auth = auth;
        this.store = store;
        this.loader = loader;
        this.engine = engine;
        this.json = json;
    }

    @Override
    @Transactional(readOnly = true)
    public ObjectNode summary(DashboardFilter filter) {
        Result result = compute(filter, true);
        JsonNode cards = result.cards();
        boolean amounts = cards.path("canSeeAmount").asBoolean();

        ObjectNode out = json.createObjectNode();
        out.put("openCount", cards.path("sysTotal").path("count").asLong());
        out.put("openAmount", amounts ? cards.path("sysTotal").path("amount").asDouble() : 0);
        out.put("closedCount", cards.path("sysTotal").path("closed").asLong());
        out.put("canSeeAmount", amounts);

        ArrayNode rows = out.putArray("rows");
        for (JsonNode row : cards.path("rows")) {
            if (row.path("hidden").asBoolean() || !row.path("tiles").isArray() || row.path("tiles").isEmpty()) {
                continue;
            }
            ObjectNode outRow = rows.addObject();
            outRow.put("dep", row.path("dep").asText());
            ArrayNode tiles = outRow.putArray("tiles");
            for (JsonNode tile : row.path("tiles")) {
                ObjectNode copy = ((ObjectNode) tile).deepCopy();
                copy.remove("jobIds");
                copy.remove("itemIds");
                if (!amounts) {
                    copy.put("amount", 0);
                }
                tiles.add(copy);
            }
        }
        if (amounts) {
            out.set("reconcile", cards.path("reconcile"));
        }
        out.set("years", cards.path("years"));
        out.set("owners", cards.path("owners"));
        return out;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ObjectNode> card(String key, DashboardFilter filter, String query, int page, int size) {
        Result result = compute(filter, false);
        JsonNode tile = tiles(result, null).stream()
                .filter(item -> item.path("key").asText().equals(key))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Card not found"));

        String needle = lower(query);
        List<ObjectNode> rows = new ArrayList<>();
        for (JsonNode id : tile.path("jobIds")) {
            ObjectNode project = result.data().projects().get(id.asText());
            if (project != null && matches(project, needle)) {
                rows.add(row(result, project));
            }
        }
        // The old tables put the job that has waited longest in its current step first.
        rows.sort(Comparator.comparingLong((ObjectNode item) -> item.path("stuckDays").asLong()).reversed());

        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE);
        int from = (int) Math.min((long) (safePage - 1) * safeSize, rows.size());
        int to = Math.min(from + safeSize, rows.size());
        return new PageResponse<>(rows.subList(from, to), rows.size(), safePage, safeSize);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ObjectNode> search(DashboardFilter filter, String query, String row, String card, int limit) {
        String needle = lower(query);
        if (needle.isEmpty()) {
            return List.of();
        }
        Result result = compute(filter, false);
        int max = Math.min(Math.max(limit, 1), 100);
        boolean inRow = row != null && !row.isBlank();
        boolean inCard = card != null && !card.isBlank();

        Collection<String> candidates = result.data().projects().keySet();
        Map<String, List<String>> cardsOf = new LinkedHashMap<>();
        if (inRow || inCard) {
            for (JsonNode tile : tiles(result, inRow ? row : null)) {
                String key = tile.path("key").asText();
                if (inCard ? !key.equals(card) : tile.path("all").asBoolean()) {
                    continue;
                }
                for (JsonNode id : tile.path("jobIds")) {
                    cardsOf.computeIfAbsent(id.asText(), ignored -> new ArrayList<>()).add(key);
                }
            }
            candidates = new LinkedHashSet<>(cardsOf.keySet());
        }

        List<ObjectNode> hits = new ArrayList<>();
        for (String id : candidates) {
            ObjectNode project = result.data().projects().get(id);
            if (project == null || !matches(project, needle)) {
                continue;
            }
            ObjectNode hit = row(result, project);
            ArrayNode cards = hit.putArray("cards");
            cardsOf.getOrDefault(id, List.of()).forEach(cards::add);
            hits.add(hit);
            if (hits.size() >= max) {
                break;
            }
        }
        return hits;
    }

    /** Cards in the rows this person can see, optionally from one department row. */
    private List<JsonNode> tiles(Result result, String dep) {
        List<JsonNode> tiles = new ArrayList<>();
        for (JsonNode row : result.cards().path("rows")) {
            if (row.path("hidden").asBoolean() || (dep != null && !row.path("dep").asText().equals(dep))) {
                continue;
            }
            row.path("tiles").forEach(tiles::add);
        }
        return tiles;
    }

    private Result compute(DashboardFilter filter, boolean summaryOnly) {
        MeResponse me = auth.me();
        ObjectNode input = json.createObjectNode();
        input.set("currentUser", currentUser(me));
        ObjectNode filters = input.putObject("filters");
        filters.put("year", filter.year());
        filters.put("month", filter.month());
        filters.put("owner", filter.owner());
        input.put("viewDept", canSwitchView(me) ? filter.viewDept() : "");
        // Summary responses drop job ids; skip reconcile there — it is the expensive second pass.
        input.put("summaryOnly", summaryOnly);
        input.put("skipReconcile", summaryOnly);

        DashboardData data = loader.load();
        String inputJson = input.toString();
        String key = data.version() + '\n' + LocalDate.now(engine.zone()) + '\n' + inputJson;
        synchronized (cache) {
            Result hit = cache.get(key);
            if (hit != null && System.currentTimeMillis() - hit.createdAt() < CACHE_MILLIS) {
                return hit;
            }
        }
        // Coalesce concurrent identical runs on the caller thread (Graal contexts are pooled/synced).
        CompletableFuture<Result> created = new CompletableFuture<>();
        CompletableFuture<Result> existing = inflight.putIfAbsent(key, created);
        if (existing != null) {
            return existing.join();
        }
        try {
            long engineStarted = System.currentTimeMillis();
            String raw = engine.run(inputJson, data);
            long engineMs = System.currentTimeMillis() - engineStarted;
            Result result = new Result(System.currentTimeMillis(), data, json.readTree(raw));
            synchronized (cache) {
                cache.put(key, result);
            }
            if (engineMs >= 1000) {
                org.slf4j.LoggerFactory.getLogger(DashboardServiceImpl.class)
                        .info("Dashboard engine run {} ms (summaryOnly={}, viewDept={})",
                                engineMs, summaryOnly, filter.viewDept());
            }
            created.complete(result);
            return result;
        } catch (com.fasterxml.jackson.core.JsonProcessingException exception) {
            IllegalStateException failure = new IllegalStateException("Dashboard rules returned unreadable data", exception);
            created.completeExceptionally(failure);
            throw failure;
        } catch (RuntimeException | Error exception) {
            created.completeExceptionally(exception);
            throw exception;
        } finally {
            inflight.remove(key, created);
        }
    }

    private static boolean canSwitchView(MeResponse me) {
        String role = me.roleCode() == null ? "" : me.roleCode().toUpperCase(Locale.ROOT);
        return me.paul() || role.contains("ADMIN") || "ผู้บริหาร".equals(me.department())
                || VIEW_SWITCHERS.contains(lower(me.email()));
    }

    /** The old client's {@code currentUser}: the account, overlaid with its {@code userProfiles} document. */
    private ObjectNode currentUser(MeResponse me) {
        String uid = String.valueOf(me.userId());
        ObjectNode profile = json.createObjectNode();
        profile.put("id", uid);
        profile.put("uid", uid);
        profile.put("email", me.email());
        profile.put("role", me.roleCode());
        profile.put("department", me.department() == null ? "" : me.department());
        profile.put("displayName", me.displayName());
        profile.put("name", me.displayName());
        profile.put("paul", me.paul());
        ObjectNode perms = profile.putObject("perms");
        ObjectNode pages = perms.putObject("pages");
        if (me.pages() != null) {
            me.pages().stream().sorted().forEach(page -> pages.put(page, true));
        }
        ObjectNode caps = perms.putObject("caps");
        if (me.caps() != null) {
            me.caps().stream().sorted().forEach(cap -> caps.put(cap, true));
        }
        store.find("userProfiles", uid).map(StoredDoc::body).ifPresent(body -> {
            try {
                if (json.readTree(body) instanceof ObjectNode stored) {
                    profile.setAll(stored);
                    profile.put("id", uid);
                    profile.put("uid", uid);
                    profile.put("email", me.email());
                    profile.put("_profile", true);
                }
            } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) {
                // An unreadable profile document leaves the account's own settings.
            }
        });

        ObjectNode user = json.createObjectNode();
        user.put("uid", uid);
        user.put("email", me.email());
        user.put("name", me.displayName() == null || me.displayName().isBlank() ? me.email() : me.displayName());
        user.set("profile", profile);
        return user;
    }

    /** The table columns of one project. */
    private ObjectNode row(Result result, ObjectNode project) {
        String id = project.path("id").asText();
        JsonNode info = result.cards().path("rowInfo").path(id);
        ObjectNode row = json.createObjectNode();
        row.put("id", id);
        row.put("year", text(project, "year"));
        row.put("month", text(project, "month"));
        row.put("docNo", first(info.path("docNo").asText(""), text(project, "docNumber"), stageNo(project, "QT")));
        row.put("soNo", stageNo(project, "SO"));
        row.put("qtNo", stageNo(project, "QT"));
        row.put("ivNo", stageNo(project, "IV"));
        row.put("biNo", stageNo(project, "BI"));
        row.put("customer", first(text(project, "customer"), text(project, "customerName")));
        row.put("owner", text(project, "primaryOwner"));
        row.put("group", text(project, "group"));
        row.put("branch", text(project, "branch"));
        row.put("amount", result.cards().path("canSeeAmount").asBoolean() ? project.path("value").asDouble(0) : 0);
        row.put("status", text(project, "statusText"));
        row.put("notes", text(project, "notes"));
        row.put("where", info.path("where").asText(""));
        row.put("stuckDays", info.path("stuckDays").asLong(0));
        row.put("overDays", info.path("overDays").asLong(0));
        row.put("installDate", info.path("installDate").asText(""));
        row.put("installDone", info.path("installDone").asBoolean());
        row.put("installLate", info.path("installLate").asBoolean());
        return row;
    }

    private static boolean matches(ObjectNode project, String needle) {
        if (needle.isEmpty()) {
            return true;
        }
        return lower(String.join(" ",
                text(project, "docNumber"), stageNo(project, "SO"), stageNo(project, "QT"), stageNo(project, "IV"),
                stageNo(project, "BI"), stageNo(project, "PAID"), text(project, "customer"),
                text(project, "customerName"), text(project, "primaryOwner"), text(project, "branch"),
                text(project, "group"), text(project, "installerName"))).contains(needle);
    }

    private static String stageNo(ObjectNode project, String stage) {
        return project.path("stages").path(stage).path("docNumber").asText("").trim();
    }

    private static String text(ObjectNode project, String field) {
        JsonNode value = project.path(field);
        return value.isValueNode() && !value.isNull() ? value.asText() : "";
    }

    private static String first(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return "";
    }

    private static String lower(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
}
