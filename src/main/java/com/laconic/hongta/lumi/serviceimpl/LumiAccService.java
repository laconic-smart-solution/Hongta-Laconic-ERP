package com.laconic.hongta.lumi.serviceimpl;

import com.laconic.hongta.lumi.repository.LumiStore;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class LumiAccService {

    private static final Map<String, String> DEPTS = Map.of(
            "acct", "บัญชี", "sales", "ฝ่ายขาย", "prod", "ผลิต", "purchasing", "จัดซื้อ");

    private final LumiStore lumi;
    private final LumiLine line;
    private final StoreRepository store;
    private final LumiLogService logs;

    public LumiAccService(LumiStore lumi, LumiLine line, StoreRepository store, LumiLogService logs) {
        this.lumi = lumi;
        this.line = line;
        this.store = store;
        this.logs = logs;
    }

    public String webhook(byte[] raw, String signature) {
        Map<String, Object> cfg = line.setting("lineAcc");
        String secret = text(cfg, "channelSecret");
        if (secret.isBlank() || !line.signature(raw, signature, secret)) {
            return "bad signature";
        }
        Map<String, Object> body = line.read(new String(raw, java.nio.charset.StandardCharsets.UTF_8));
        if (!(body.get("events") instanceof List<?> events)) {
            return "ok";
        }
        String token = text(cfg, "channelToken");
        Set<String> allow = allow(cfg.get("allowedIds"));
        for (Object item : events) {
            if (item instanceof Map<?, ?> rawEvent) {
                @SuppressWarnings("unchecked")
                Map<String, Object> event = (Map<String, Object>) rawEvent;
                logs.record(event);
                handle(event, cfg, token, allow);
            }
        }
        return "ok";
    }

    private void handle(Map<String, Object> event, Map<String, Object> cfg, String token, Set<String> allow) {
        if (!"message".equals(event.get("type")) && !"postback".equals(event.get("type"))) {
            return;
        }
        Map<String, Object> source = map(event.get("source"));
        String srcId = first(source, "groupId", "roomId", "userId");
        boolean group = "group".equals(source.get("type")) || "room".equals(source.get("type"));
        if (!allow.isEmpty() && !allow.contains(srcId) && group) {
            return;
        }
        if (!"message".equals(event.get("type"))) {
            line.reply(text(event, "replyToken"), "รับปุ่มแล้วค่ะ พิมพ์คำสั่งเป็นข้อความได้เลยนะคะ", token);
            return;
        }
        Map<String, Object> message = map(event.get("message"));
        if (!"text".equals(message.get("type"))) {
            Map<String, Object> pending = new LinkedHashMap<>();
            pending.put("srcId", srcId);
            pending.put("uid", text(source, "userId"));
            pending.put("fileName", text(message, "fileName"));
            pending.put("atMs", Instant.now().toEpochMilli());
            String id = "f_" + text(message, "id", String.valueOf(pending.get("atMs")));
            lumi.saveJson("HT_LUMI_FILE", "FILE_ID", id, line.write(pending), "LINE_UID", text(source, "userId"));
            return;
        }
        String question = text(message, "text");
        boolean mentioned = question.toLowerCase(Locale.ROOT).matches("(?s).*(\\blumi\\b|ลูมิ|บอท|bot).*");
        if (group && !mentioned) {
            return;
        }
        String replyToken = text(event, "replyToken");
        String dept = deptOf(question);
        if (group && dept != null) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("dept", dept);
            row.put("name", srcId);
            lumi.saveJson("HT_LUMI_GROUP", "GROUP_ID", srcId, line.write(row), null, null);
            line.reply(replyToken, "จำได้แล้วค่ะ กลุ่มนี้คือ " + DEPTS.get(dept), token);
            return;
        }
        String code = codeOf(question);
        if (code != null && question.matches("(?i).*(ไฟล์ของงาน|ไฟล์งาน|ดูไฟล์).*")) {
            line.reply(replyToken, taskText(findTask(code)), token);
            return;
        }
        if (question.matches("(?i).*(งานทั้งหมด|รายการงาน|งานของฉัน).*")) {
            line.reply(replyToken, openTasks(srcId), token);
            return;
        }
        if (code != null && question.matches("(?i).*(เสร็จแล้ว|ส่งงาน|ทำเสร็จ).*")) {
            line.reply(replyToken, finish(code, text(source, "userId")), token);
            return;
        }
        String contact = contact(question);
        if (contact != null) {
            line.reply(replyToken, contact, token);
            return;
        }
        remember(text(source, "userId"), question);
        String apiKey = text(cfg, "apiKey");
        String answer = line.claude(apiKey,
                "คุณคือ Lumi ผู้ช่วยหงต๋า ตอบสั้น เป็นกันเอง ภาษาเดียวกับคำถาม ตัวเลขต้องมาจากข้อมูลที่ให้เท่านั้น",
                "งานที่เปิดอยู่:\n" + openTasks(srcId) + "\n\nคำถาม: " + question, 700);
        line.reply(replyToken, answer.isBlank() ? "ยังไม่แน่ใจค่ะ ลองพิมพ์รหัสงานหรือชื่อลูกค้าให้ชัดขึ้นนะคะ" : answer, token);
    }

    private String finish(String code, String uid) {
        String body = lumi.bodies("HT_LUMI_TASK").stream()
                .filter(item -> item != null && item.contains(code))
                .findFirst().orElse(null);
        if (body == null) {
            return "หางานรหัส " + code + " ไม่เจอค่ะ";
        }
        Map<String, Object> task = line.read(body);
        task.put("done", true);
        task.put("doneBy", uid);
        task.put("doneAt", Instant.now().toString());
        lumi.saveJson("HT_LUMI_TASK", "TASK_ID", String.valueOf(task.getOrDefault("id", code)), line.write(task), "DONE_FLAG", "Y");
        return "รับทราบค่ะ ปิดงาน " + code + " แล้ว";
    }

    private String openTasks(String groupId) {
        StringBuilder text = new StringBuilder();
        for (String body : lumi.bodies("HT_LUMI_TASK")) {
            Map<String, Object> task = line.read(body);
            if (Boolean.TRUE.equals(task.get("done"))) {
                continue;
            }
            if (!groupId.isBlank() && task.get("groupId") != null && !groupId.equals(String.valueOf(task.get("groupId")))
                    && !groupId.equals(String.valueOf(task.get("userId")))) {
                continue;
            }
            text.append('[').append(task.getOrDefault("code", "—")).append("] ")
                    .append(task.getOrDefault("task", "")).append('\n');
        }
        return text.isEmpty() ? "ยังไม่มีงานค้างค่ะ" : text.toString();
    }

    private String findTask(String code) {
        for (String body : lumi.bodies("HT_LUMI_TASK")) {
            if (body != null && body.contains(code)) {
                return body;
            }
        }
        return "";
    }

    private String taskText(String body) {
        if (body.isBlank()) {
            return "หางานนี้ไม่เจอค่ะ";
        }
        Map<String, Object> task = line.read(body);
        return String.valueOf(task.getOrDefault("code", "")) + " " + task.getOrDefault("task", "");
    }

    private void remember(String uid, String question) {
        if (uid.isBlank()) {
            return;
        }
        Map<String, Object> person = line.read(lumi.json("HT_LUMI_PERSON", "PERSON_ID", uid).orElse("{}"));
        person.put("userId", uid);
        person.putIfAbsent("seenAt", Instant.now().toString());
        person.put("lastText", question.substring(0, Math.min(120, question.length())));
        lumi.saveJson("HT_LUMI_PERSON", "PERSON_ID", uid, line.write(person), "LINE_USER_ID", uid);
    }

    private String contact(String question) {
        if (!question.matches("(?i).*(ติดต่อ|เบอร์|โทร|联系).*")) {
            return null;
        }
        String needle = question.toLowerCase(Locale.ROOT);
        for (StoredDoc doc : store.list("customers", 1, 500)) {
            Map<String, Object> customer = line.read(doc.body());
            String name = String.valueOf(customer.getOrDefault("customerName", "")).toLowerCase(Locale.ROOT);
            if (name.length() >= 3 && needle.contains(name)) {
                return name + " " + customer.getOrDefault("tel", customer.getOrDefault("phone", ""));
            }
        }
        return null;
    }

    private static String deptOf(String question) {
        String value = question.toLowerCase(Locale.ROOT);
        if (value.contains("บัญชี") || value.contains("会计")) return "acct";
        if (value.contains("ฝ่ายขาย") || value.contains("销售")) return "sales";
        if (value.contains("ผลิต") || value.contains("生产")) return "prod";
        if (value.contains("จัดซื้อ") || value.contains("采购")) return "purchasing";
        return null;
    }

    private static String codeOf(String question) {
        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("\\b([A-Z]{2,}\\d{6,})\\b").matcher(question.toUpperCase(Locale.ROOT));
        return matcher.find() ? matcher.group(1) : null;
    }

    private static Set<String> allow(Object value) {
        if (value instanceof List<?> list) {
            return list.stream().map(String::valueOf).filter(item -> !item.isBlank()).collect(java.util.stream.Collectors.toSet());
        }
        if (value instanceof String text && !text.isBlank()) {
            return java.util.Arrays.stream(text.split(",")).map(String::trim).filter(item -> !item.isBlank())
                    .collect(java.util.stream.Collectors.toSet());
        }
        return Set.of();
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
}
