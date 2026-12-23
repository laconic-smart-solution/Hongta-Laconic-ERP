package com.laconic.hongta.lumi.serviceimpl;

import com.laconic.hongta.lumi.repository.LumiStore;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class LumiReportService {

    private static final ZoneId BKK = ZoneId.of("Asia/Bangkok");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    private final LumiStore store;
    private final LumiLine line;

    public LumiReportService(LumiStore store, LumiLine line) {
        this.store = store;
        this.line = line;
    }

    public synchronized Map<String, Object> maybe(boolean force) {
        Map<String, Object> cfg = line.setting("logbot");
        String secretOk = text(cfg, "channelToken");
        if (secretOk.isBlank()) {
            return Map.of("ok", false, "skipped", "no config");
        }
        ZonedDateTime now = ZonedDateTime.now(BKK);
        int hour = cfg.get("reportHour") instanceof Number number ? number.intValue() : 9;
        String today = now.format(DAY);
        Map<String, Object> state = line.read(store.setting("logbotState").orElse("{}"));
        if (!force && (now.getHour() != hour || today.equals(String.valueOf(state.get("reportDay"))))) {
            return Map.of("ok", true, "skipped", "not due");
        }
        state.put("reportDay", today);
        line.saveSetting("logbotState", state);
        ZonedDateTime start = now.toLocalDate().atStartOfDay(BKK);
        long from = start.minusDays(1).toInstant().toEpochMilli();
        long to = start.toInstant().toEpochMilli();
        List<LumiStore.ChatRow> rows = store.chats(from, to, 1200);
        StringBuilder log = new StringBuilder();
        for (LumiStore.ChatRow row : rows) {
            Map<String, Object> rec = line.read(row.body());
            if ("user".equals(rec.get("chatType"))) {
                continue;
            }
            log.append(text(rec, "chatName")).append(" / ").append(text(rec, "who")).append(": ")
                    .append(text(rec, "text")).append('\n');
        }
        String apiKey = text(cfg, "apiKey");
        String summary = line.claude(apiKey,
                "สรุปรายงานประจำวันของหงต๋าจากบันทึกไลน์เมื่อวาน เป็นภาษาไทยกระชับ: ใครตามงานอะไร ปัญหาหน้างาน และเรื่องที่เจอบ่อย ห้ามเดาถ้าไม่มีในบันทึก",
                log.isEmpty() ? "ไม่มีข้อความเมื่อวาน" : log.toString(), 1200);
        if (summary.isBlank()) {
            summary = "รายงานเมื่อวาน: " + rows.size() + " ข้อความ";
        }
        String token = text(cfg, "channelToken");
        int sent = 0;
        if (cfg.get("reportTo") instanceof List<?> targets) {
            for (Object target : targets) {
                String uid = target instanceof Map<?, ?> map ? String.valueOf(map.get("uid")) : String.valueOf(target);
                if (line.push(uid, "รายงานประจำวัน " + today + "\n" + summary, token)) {
                    sent++;
                }
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("messages", rows.size());
        out.put("sent", sent);
        out.put("at", Instant.now().toString());
        return out;
    }

    public Map<String, Object> poke(String secret, boolean force) {
        Map<String, Object> mail = line.setting("mailIngest");
        Map<String, Object> cfg = line.setting("logbot");
        String expected = text(mail, "secret");
        if (expected.isBlank()) {
            expected = text(cfg, "mailSecret");
        }
        if (expected.isBlank() || !expected.equals(secret)) {
            return Map.of("ok", false, "error", "bad secret");
        }
        return maybe(force);
    }

    private static String text(Map<String, Object> body, String key) {
        Object value = body.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }
}
