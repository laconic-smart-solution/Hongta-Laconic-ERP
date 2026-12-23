package com.laconic.hongta.phase2.debt;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** View-only debt follow-up alerts (Asia/Bangkok). */
public final class DebtFollowupSupport {

    private static final ZoneId BANGKOK = ZoneId.of("Asia/Bangkok");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ISO_LOCAL_DATE;

    private DebtFollowupSupport() {
    }

    public static String debtBangkokDay(Instant now) {
        return LocalDate.ofInstant(now, BANGKOK).format(DAY);
    }

    public static List<Map<String, Object>> debtFollowupAlerts(List<Map<String, Object>> orders, String today) {
        Long current = dayNumber(today);
        if (current == null || orders == null) {
            return List.of();
        }
        List<FollowEvent> events = followEvents(orders).stream()
                .filter(f -> f.day != null && f.day <= current)
                .toList();
        Map<String, Map<String, Object>> buckets = new LinkedHashMap<>();
        for (Map<String, Object> p : orders) {
            Long due = dayNumber(String.valueOf(p.getOrDefault("debtNextDate", "")));
            if (due == null || due - current > 3) {
                continue;
            }
            long scheduled = parseTime(p.get("debtNextAt"));
            boolean completed = events.stream().anyMatch(f ->
                    (f.company || String.valueOf(p.get("id")).equals(f.id))
                            && f.day >= due
                            && (scheduled == Long.MIN_VALUE || f.time >= scheduled));
            if (completed) {
                continue;
            }
            String date = String.valueOf(p.get("debtNextDate")).substring(0, 10);
            Map<String, Object> alert = buckets.computeIfAbsent(date, d -> {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("date", d);
                row.put("days", due - current);
                row.put("round", events.size() + 1);
                row.put("ids", new ArrayList<String>());
                return row;
            });
            @SuppressWarnings("unchecked")
            List<String> ids = (List<String>) alert.get("ids");
            String id = String.valueOf(p.get("id"));
            if (!ids.contains(id)) {
                ids.add(id);
            }
        }
        return buckets.values().stream()
                .sorted(Comparator.comparingLong(a -> ((Number) a.get("days")).longValue()))
                .toList();
    }

    private static List<FollowEvent> followEvents(List<Map<String, Object>> orders) {
        Map<String, FollowEvent> events = new HashMap<>();
        for (Map<String, Object> p : orders) {
            Object follows = p.get("debtFollowUps");
            if (!(follows instanceof List<?> list)) {
                continue;
            }
            for (Object row : list) {
                if (!(row instanceof Map<?, ?> f)) {
                    continue;
                }
                Object note = f.get("note");
                Object result = f.get("result");
                Object channel = f.get("channel");
                Object reason = f.get("reason");
                Object kind = f.get("kind");
                if (note == null && result == null && channel == null && reason == null && !"progress".equals(kind)) {
                    continue;
                }
                long time = parseTime(f.get("at"));
                if (time == Long.MIN_VALUE || "system".equals(kind)) {
                    continue;
                }
                boolean company = "company".equals(f.get("scope"));
                Object byObj = f.get("by");
                String key = String.join("|", company ? "company" : String.valueOf(p.get("id")), byObj == null ? "" : String.valueOf(byObj), String.valueOf(time));
                if (events.containsKey(key)) {
                    continue;
                }
                events.put(key, new FollowEvent(time, dayNumber(debtBangkokDay(Instant.ofEpochMilli(time))), company, String.valueOf(p.get("id"))));
            }
        }
        return new ArrayList<>(events.values());
    }

    private static Long dayNumber(String value) {
        try {
            String s = value == null ? "" : value.substring(0, Math.min(10, value.length()));
            LocalDate d = LocalDate.parse(s);
            return d.toEpochDay();
        } catch (Exception ex) {
            return null;
        }
    }

    private static long parseTime(Object value) {
        if (value == null) {
            return Long.MIN_VALUE;
        }
        try {
            return Instant.parse(String.valueOf(value)).toEpochMilli();
        } catch (Exception ex) {
            try {
                return Long.parseLong(String.valueOf(value));
            } catch (Exception ignored) {
                return Long.MIN_VALUE;
            }
        }
    }

    private record FollowEvent(long time, Long day, boolean company, String id) {
    }
}
