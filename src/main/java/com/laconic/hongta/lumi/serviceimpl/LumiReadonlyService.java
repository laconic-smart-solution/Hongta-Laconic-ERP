package com.laconic.hongta.lumi.serviceimpl;

import com.laconic.hongta.lumi.repository.LumiStore;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class LumiReadonlyService {

    private static final List<String> BASE = List.of(
            "C1b80291f2f5be13f051d9eb352f1c65f", "Cf3954f75e6e684c2ba98075462db24cc",
            "C65cde9078d622c93e3d77d55e6259393", "C2e4b2abca93d3bab7cac23a09b07ec1d",
            "Ce179c05ad1060d755ad23f8f7a16535d", "C120d93a352faea839586ebd390fb0a97",
            "Cd08ab6647946e8bc2dfb3c2a8f5c58ac", "C4f17e20066bc5233d106a2267b18c3aa",
            "C85175398d831c90e7038f4c7a14d9883");
    private static final String OH_EXTRA = "C73a0db6e566ba38b2504c274eab3060f";
    private static final Map<String, String> NAMES = Map.ofEntries(
            Map.entry("C1b80291f2f5be13f051d9eb352f1c65f", "ฝ่ายขายหงต๋า อินทีเรีย"),
            Map.entry("Cf3954f75e6e684c2ba98075462db24cc", "MGR-HongTa"),
            Map.entry("C65cde9078d622c93e3d77d55e6259393", "hongta&zen corp"),
            Map.entry("C2e4b2abca93d3bab7cac23a09b07ec1d", "Room Design x Hongta"),
            Map.entry("Ce179c05ad1060d755ad23f8f7a16535d", "TPC FC x HONGTA"),
            Map.entry("C120d93a352faea839586ebd390fb0a97", "Bonus suki Big C ตรัง"),
            Map.entry("Cd08ab6647946e8bc2dfb3c2a8f5c58ac", "101 x หงต๋า อินทีเรีย"),
            Map.entry("C4f17e20066bc5233d106a2267b18c3aa", "ความคืบหน้าติดตามลูกหนี้เก่า"),
            Map.entry("C85175398d831c90e7038f4c7a14d9883", "SALE_HT"),
            Map.entry(OH_EXTRA, "หงต๋า admin"));

    private final LumiStore store;
    private final LumiLine line;

    public LumiReadonlyService(LumiStore store, LumiLine line) {
        this.store = store;
        this.line = line;
    }

    public Map<String, Object> read(String authorization, String sinceRaw, String untilRaw, Integer limit, String ip) {
        Map<String, Object> cfg = line.setting("readonlyApi");
        if (Boolean.FALSE.equals(cfg.get("enabled")) || !(cfg.get("keys") instanceof List<?> keys) || keys.isEmpty()) {
            return Map.of("ok", false, "error", "disabled");
        }
        String token = bearer(authorization);
        Map<String, Object> who = match(keys, token);
        if (who == null) {
            store.access("?", "", ip, 0, false, "unauthorized");
            return Map.of("ok", false, "error", "unauthorized");
        }
        if (sinceRaw == null || sinceRaw.isBlank()) {
            return Map.of("ok", false, "error", "missing_since");
        }
        Instant since;
        try {
            since = Instant.parse(sinceRaw);
        } catch (Exception exception) {
            return Map.of("ok", false, "error", "bad_since");
        }
        Instant until = null;
        if (untilRaw != null && !untilRaw.isBlank()) {
            try {
                until = Instant.parse(untilRaw);
            } catch (Exception exception) {
                return Map.of("ok", false, "error", "bad_until");
            }
        }
        int cap = limit == null || limit < 1 ? 800 : Math.min(limit, 800);
        Set<String> allowed = "oh".equals(who.get("scope"))
                ? Set.copyOf(concat(BASE, OH_EXTRA))
                : Set.copyOf(BASE);
        List<LumiStore.ChatRow> rows = store.chats(since.toEpochMilli(), until == null ? null : until.toEpochMilli(), cap);
        List<Map<String, Object>> messages = new ArrayList<>();
        String last = "";
        for (LumiStore.ChatRow row : rows) {
            Map<String, Object> rec = line.read(row.body());
            String created = text(rec, "createdAt");
            if (!created.isBlank()) {
                last = created;
            }
            String chatId = text(rec, "chatId");
            if (!allowed.contains(chatId)) {
                continue;
            }
            Map<String, Object> message = new LinkedHashMap<>();
            message.put("createdAt", created);
            message.put("chatName", text(rec, "chatName").isBlank() ? NAMES.getOrDefault(chatId, "") : text(rec, "chatName"));
            message.put("who", text(rec, "who"));
            message.put("msgType", text(rec, "msgType"));
            message.put("text", text(rec, "text"));
            message.put("fileName", text(rec, "fileName"));
            message.put("tag", text(rec, "tag"));
            messages.add(message);
        }
        boolean hasMore = rows.size() >= cap;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("count", messages.size());
        out.put("read", rows.size());
        out.put("limit", cap);
        out.put("since", since.toString());
        out.put("until", until == null ? null : until.toString());
        out.put("hasMore", hasMore);
        out.put("nextSince", hasMore ? last : null);
        out.put("messages", messages);
        store.access(String.valueOf(who.get("label")), String.valueOf(who.get("scope")), ip, rows.size(), true, sinceRaw);
        return out;
    }

    private Map<String, Object> match(List<?> keys, String token) {
        if (token.isBlank()) {
            return null;
        }
        String hash = sha256(token);
        Map<String, Object> hit = null;
        for (Object item : keys) {
            if (!(item instanceof Map<?, ?> raw)) {
                continue;
            }
            if (Boolean.FALSE.equals(raw.get("enabled"))) {
                continue;
            }
            Object keyHash = raw.get("keyHash");
            if (keyHash != null && hash.equalsIgnoreCase(String.valueOf(keyHash))) {
                hit = new LinkedHashMap<>();
                hit.put("label", raw.get("label") == null ? "?" : raw.get("label"));
                hit.put("scope", "oh".equals(raw.get("scope")) ? "oh" : "base");
            }
        }
        return hit;
    }

    private static String bearer(String authorization) {
        if (authorization == null) {
            return "";
        }
        String value = authorization.trim();
        return value.regionMatches(true, 0, "Bearer ", 0, 7) ? value.substring(7).trim() : "";
    }

    private static String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception exception) {
            return "";
        }
    }

    private static List<String> concat(List<String> base, String extra) {
        List<String> all = new ArrayList<>(base);
        all.add(extra);
        return all;
    }

    private static String text(Map<String, Object> body, String key) {
        Object value = body.get(key);
        return value == null ? "" : String.valueOf(value);
    }
}
