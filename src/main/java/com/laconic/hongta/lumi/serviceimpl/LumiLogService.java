package com.laconic.hongta.lumi.serviceimpl;

import com.laconic.hongta.lumi.repository.LumiStore;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class LumiLogService {

    private static final ZoneId BKK = ZoneId.of("Asia/Bangkok");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(BKK);

    private final LumiStore store;
    private final LumiLine line;

    public LumiLogService(LumiStore store, LumiLine line) {
        this.store = store;
        this.line = line;
    }

    public void record(Map<String, Object> event) {
        logOne(event, "");
    }

    public String webhook(byte[] raw, String signature) {
        Map<String, Object> cfg = line.setting("logbot");
        String secret = text(cfg, "channelSecret");
        if (secret.isBlank()) {
            return "no config";
        }
        if (!line.signature(raw, signature, secret)) {
            return "bad signature";
        }
        if (Boolean.FALSE.equals(cfg.get("enabled"))) {
            return "paused";
        }
        Map<String, Object> body = line.read(new String(raw, java.nio.charset.StandardCharsets.UTF_8));
        Object events = body.get("events");
        if (!(events instanceof List<?> list)) {
            return "ok";
        }
        String token = text(cfg, "channelToken");
        String apiKey = text(cfg, "apiKey");
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> rawEvent)) {
                continue;
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> event = (Map<String, Object>) rawEvent;
            logOne(event, token);
            answerDm(event, cfg, token, apiKey);
        }
        return "ok";
    }

    public int archiveMail(List<Map<String, Object>> messages, String mailbox) {
        Map<String, Object> cfg = line.setting("logbot");
        if (!Boolean.TRUE.equals(cfg.get("mailLog"))) {
            return 0;
        }
        int added = 0;
        for (Map<String, Object> message : messages) {
            String gid = text(message, "gmailId");
            if (gid.isBlank()) {
                gid = text(message, "id");
            }
            if (gid.isBlank()) {
                continue;
            }
            long ts = Instant.now().toEpochMilli();
            Map<String, Object> rec = new LinkedHashMap<>();
            rec.put("ts", ts);
            rec.put("day", DAY.format(Instant.ofEpochMilli(ts)));
            rec.put("chatType", "mail");
            rec.put("chatId", "mail:" + mailbox);
            rec.put("chatName", "sales".equals(mailbox) ? "เมลฝ่ายขาย" : "เมล " + mailbox);
            rec.put("who", text(message, "from"));
            rec.put("msgType", "mail");
            rec.put("text", (text(message, "subject") + "\n" + text(message, "bodyText", "snippet")).trim());
            rec.put("fileName", "");
            rec.put("tag", "อีเมล");
            rec.put("createdAt", Instant.now().toString());
            if (store.insertChat("g_" + gid.replaceAll("[^A-Za-z0-9_-]", ""), ts, "mail:" + mailbox, "", line.write(rec))) {
                added++;
            }
        }
        return added;
    }

    private void logOne(Map<String, Object> event, String token) {
        Map<String, Object> source = map(event.get("source"));
        String chatId = first(source, "groupId", "roomId", "userId");
        if (chatId.isBlank()) {
            return;
        }
        Map<String, Object> message = map(event.get("message"));
        String messageId = text(message, "id");
        long ts = number(event.get("timestamp"));
        if (ts == 0) {
            ts = Instant.now().toEpochMilli();
        }
        String type = text(message, "type");
        if (type.isBlank()) {
            type = text(event, "type");
        }
        String text = "text".equals(type) ? text(message, "text") : "";
        String fileName = "file".equals(type) ? text(message, "fileName")
                : "image".equals(type) ? "รูป" : "video".equals(type) ? "วิดีโอ" : "audio".equals(type) ? "เสียง" : "";
        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("ts", ts);
        rec.put("day", DAY.format(Instant.ofEpochMilli(ts)));
        rec.put("chatType", text(source, "type"));
        rec.put("chatId", chatId);
        rec.put("chatName", chatId);
        rec.put("userId", text(source, "userId"));
        rec.put("who", text(source, "userId"));
        rec.put("msgType", type);
        rec.put("text", text);
        rec.put("fileName", fileName);
        rec.put("tag", text.isBlank() ? (fileName.isBlank() ? "" : "ส่งไฟล์") : "");
        rec.put("createdAt", Instant.now().toString());
        String id = messageId.isBlank() ? "e_" + chatId + "_" + ts : "m_" + messageId;
        store.insertChat(id, ts, chatId, text(source, "userId"), line.write(rec));
        if (!token.isBlank() && "user".equals(text(source, "type"))) {
            rec.put("who", text(source, "userId"));
        }
    }

    private void answerDm(Map<String, Object> event, Map<String, Object> cfg, String token, String apiKey) {
        Map<String, Object> source = map(event.get("source"));
        if (!"user".equals(text(source, "type"))) {
            return;
        }
        Map<String, Object> message = map(event.get("message"));
        if (!"text".equals(text(message, "type"))) {
            return;
        }
        String uid = text(source, "userId");
        if (!canAsk(uid, cfg)) {
            return;
        }
        String question = text(message, "text");
        List<LumiStore.ChatRow> rows = store.chats(Instant.now().toEpochMilli() - 3L * 24 * 3600 * 1000, null, 200);
        StringBuilder log = new StringBuilder();
        for (LumiStore.ChatRow row : rows) {
            Map<String, Object> rec = line.read(row.body());
            log.append(text(rec, "day")).append(' ').append(text(rec, "chatName")).append(' ')
                    .append(text(rec, "who")).append(": ").append(text(rec, "text")).append('\n');
        }
        String answer = line.claude(apiKey,
                "คุณคือลูมิ เซลส์ ตอบจากบันทึกแชทที่ให้มาเท่านั้น ห้ามเดา ถ้าไม่มีข้อมูลให้บอกตรง ๆ ตอบภาษาไทยกระชับ",
                "บันทึก:\n" + log + "\nคำถาม: " + question, 1200);
        line.reply(text(event, "replyToken"), answer.isBlank() ? "ยังตอบไม่ได้ค่ะ ลองระบุวันที่ให้ชัดขึ้น" : answer, token);
    }

    private static boolean canAsk(String uid, Map<String, Object> cfg) {
        Object askers = cfg.get("askers");
        if (!(askers instanceof List<?> list) || list.isEmpty()) {
            return true;
        }
        for (Object item : list) {
            if (uid.equals(String.valueOf(item))) {
                return true;
            }
        }
        Object admins = cfg.get("admins");
        if (admins instanceof List<?> adminList) {
            for (Object item : adminList) {
                if (uid.equals(String.valueOf(item))) {
                    return true;
                }
            }
        }
        return false;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(Object value) {
        return value instanceof Map<?, ?> raw ? (Map<String, Object>) raw : new LinkedHashMap<>();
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

    private static String first(Map<String, Object> body, String... keys) {
        return text(body, keys);
    }

    private static long number(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        try {
            return value == null ? 0 : Long.parseLong(String.valueOf(value));
        } catch (NumberFormatException exception) {
            return 0;
        }
    }
}
