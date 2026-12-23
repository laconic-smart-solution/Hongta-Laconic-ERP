package com.laconic.hongta.lumi.serviceimpl;

import com.laconic.hongta.lumi.repository.LumiStore;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

@Service
public class LumiMailService {

    private static final Pattern DOC = Pattern.compile("(?i)\\b(QT|SO|SN|SX|SF|SS)\\s*[-:]?\\s*(\\d{4,})");

    private final LumiStore lumi;
    private final LumiLine line;
    private final StoreRepository store;
    private final LumiLogService logs;

    public LumiMailService(LumiStore lumi, LumiLine line, StoreRepository store, LumiLogService logs) {
        this.lumi = lumi;
        this.line = line;
        this.store = store;
        this.logs = logs;
    }

    public Map<String, Object> ingest(String secret, Map<String, Object> body) {
        Map<String, Object> cfg = line.setting("mailIngest");
        String expected = text(cfg, "secret");
        if (expected.isBlank() || !expected.equals(secret)) {
            return Map.of("ok", false, "error", "bad secret");
        }
        Map<String, Object> kill = jsonDoc("settings", "mailIngest");
        if (Boolean.FALSE.equals(kill.get("enabled"))) {
            return Map.of("ok", true, "skipped", "disabled-by-owner");
        }
        String mailbox = text(body, "mailbox");
        if (mailbox.isBlank()) {
            mailbox = "sales";
        }
        Object archive = body.get("archive");
        if (archive instanceof List<?> archived && !(body.get("messages") instanceof List<?>)) {
            return Map.of("ok", true, "archived", logs.archiveMail(maps(archived), mailbox));
        }
        List<Map<String, Object>> messages = body.get("messages") instanceof List<?> list ? maps(list) : List.of();
        Map<String, Object> state = line.read(lumi.json("HT_MAILBOX_STATE", "MAILBOX", mailbox).orElse("{}"));
        Set<String> processed = new java.util.LinkedHashSet<>();
        if (state.get("processedIds") instanceof List<?> ids) {
            ids.forEach(id -> processed.add(String.valueOf(id)));
        }
        List<String> done = new ArrayList<>();
        String apiKey = text(line.setting("logbot"), "apiKey");
        if (apiKey.isBlank()) {
            apiKey = text(cfg, "apiKey");
        }
        for (Map<String, Object> message : messages) {
            String gid = text(message, "gmailId");
            if (gid.isBlank() || processed.contains(gid)) {
                if (!gid.isBlank()) {
                    done.add(gid);
                }
                continue;
            }
            String mailText = text(message, "subject") + "\n" + text(message, "bodyText", "snippet");
            String ref = firstRef(mailText);
            Map<String, Object> project = ref.isBlank() ? null : findProject(ref);
            Map<String, Object> cls = classify(mailText, apiKey);
            Map<String, Object> finding = finding(project, cls);
            if (finding != null) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("id", gid);
                row.put("gmailId", gid);
                row.put("mailbox", mailbox);
                row.put("from", clip(text(message, "from"), 200));
                row.put("subject", clip(text(message, "subject"), 300));
                row.put("snippet", clip(text(message, "snippet"), 500));
                row.put("qt", ref);
                row.put("projectId", project == null ? "" : String.valueOf(project.getOrDefault("id", "")));
                row.put("docNumber", project == null ? "" : String.valueOf(project.getOrDefault("docNumber", "")));
                row.put("customer", project == null ? "" : String.valueOf(project.getOrDefault("customer", "")));
                row.put("category", cls.get("category"));
                row.put("intent", cls.get("intent"));
                row.put("type", finding.get("type"));
                row.put("dept", finding.get("dept"));
                row.put("priority", finding.get("priority"));
                row.put("note", finding.get("note"));
                row.put("resolved", false);
                row.put("createdAt", Instant.now().toString());
                store.save("mailTracking", gid, line.write(row), "mail-ingest");
            }
            processed.add(gid);
            done.add(gid);
        }
        int autoRead = resolveRead(mailbox, messages);
        state.put("mailbox", mailbox);
        state.put("unreadCount", messages.size());
        state.put("processedIds", processed.stream().skip(Math.max(0, processed.size() - 800)).toList());
        state.put("updatedAt", Instant.now().toString());
        lumi.saveJson("HT_MAILBOX_STATE", "MAILBOX", mailbox, line.write(state), null, null);
        int archived = logs.archiveMail(messages, mailbox);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("done", done);
        out.put("unread", messages.size());
        out.put("autoRead", autoRead);
        out.put("archived", archived);
        return out;
    }

    private int resolveRead(String mailbox, List<Map<String, Object>> messages) {
        if (messages.isEmpty()) {
            return 0;
        }
        Set<String> unread = new java.util.HashSet<>();
        messages.forEach(message -> unread.add(text(message, "gmailId")));
        int count = 0;
        for (StoredDoc doc : page("mailTracking")) {
            Map<String, Object> row = line.read(doc.body());
            if (Boolean.TRUE.equals(row.get("resolved"))) {
                continue;
            }
            if (!mailbox.equals(String.valueOf(row.getOrDefault("mailbox", "sales")))) {
                continue;
            }
            if (unread.contains(doc.docKey())) {
                continue;
            }
            row.put("resolved", true);
            row.put("resolvedBy", "อ่านใน Gmail แล้ว");
            row.put("resolvedAt", Instant.now().toString());
            row.put("id", doc.docKey());
            store.save("mailTracking", doc.docKey(), line.write(row), "mail-ingest");
            count++;
        }
        return count;
    }

    private Map<String, Object> classify(String text, String apiKey) {
        String raw = line.claude(apiKey,
                "จำแนกอีเมลเป็น JSON เท่านั้น: {\"category\":\"inquiry|order|unrelated\",\"intent\":\"approved|rejected|need_more|other\",\"grNumber\":\"\",\"summary\":\"\"}",
                text.substring(0, Math.min(4000, text.length())), 300);
        Map<String, Object> parsed = line.read(raw);
        if (parsed.isEmpty()) {
            parsed.put("category", "unrelated");
            parsed.put("intent", "other");
            parsed.put("summary", "");
        }
        return parsed;
    }

    private Map<String, Object> finding(Map<String, Object> project, Map<String, Object> cls) {
        String category = String.valueOf(cls.getOrDefault("category", "unrelated"));
        String intent = String.valueOf(cls.getOrDefault("intent", "other"));
        String summary = String.valueOf(cls.getOrDefault("summary", ""));
        if (project == null) {
            if ("inquiry".equals(category)) {
                return Map.of("type", "new_inquiry", "dept", "sales", "priority", "mid", "note", summary);
            }
            if ("order".equals(category)) {
                return Map.of("type", "unmatched", "dept", "sales", "priority", "mid", "note", summary);
            }
            return null;
        }
        if ("rejected".equals(intent)) {
            return Map.of("type", "rejected", "dept", "sales", "priority", "high", "note", summary);
        }
        if ("need_more".equals(intent)) {
            return Map.of("type", "need_more", "dept", "sales", "priority", "mid", "note", summary);
        }
        if ("approved".equals(intent)) {
            return Map.of("type", "approved_no_iv", "dept", "acct", "priority", "high", "note", summary);
        }
        return Map.of("type", "info", "dept", "", "priority", "low", "note", summary);
    }

    private Map<String, Object> findProject(String ref) {
        String needle = ref.replaceAll("[\\s\\-_]", "").toUpperCase();
        for (StoredDoc doc : page("projects")) {
            String body = doc.body() == null ? "" : doc.body().toUpperCase().replaceAll("[\\s\\-_]", "");
            if (body.contains(needle)) {
                Map<String, Object> row = line.read(doc.body());
                row.put("id", doc.docKey());
                return row;
            }
        }
        return null;
    }

    private List<StoredDoc> page(String collection) {
        long total = store.count(collection);
        List<StoredDoc> docs = new ArrayList<>();
        for (int page = 1; (page - 1L) * 2000 < Math.max(total, 1); page++) {
            List<StoredDoc> slice = store.list(collection, page, 2000);
            docs.addAll(slice);
            if (slice.size() < 2000) {
                break;
            }
        }
        return docs;
    }

    private Map<String, Object> jsonDoc(String collection, String id) {
        return store.find(collection, id).map(doc -> line.read(doc.body())).orElseGet(LinkedHashMap::new);
    }

    private static String firstRef(String text) {
        Matcher matcher = DOC.matcher(text == null ? "" : text);
        if (!matcher.find()) {
            return "";
        }
        return matcher.group(1).toUpperCase() + matcher.group(2);
    }

    private static List<Map<String, Object>> maps(List<?> list) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object item : list) {
            if (item instanceof Map<?, ?> raw) {
                @SuppressWarnings("unchecked")
                Map<String, Object> map = (Map<String, Object>) raw;
                out.add(map);
            }
        }
        return out;
    }

    private static String text(Map<String, Object> body, String... keys) {
        for (String key : keys) {
            Object value = body.get(key);
            if (value != null && !String.valueOf(value).isBlank()) {
                return String.valueOf(value).trim();
            }
        }
        return "";
    }

    private static String clip(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }
}
