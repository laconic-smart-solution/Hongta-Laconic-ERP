package com.laconic.hongta.pettylink.serviceimpl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.ForbiddenException;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.pettylink.model.PettySecret;
import com.laconic.hongta.pettylink.repository.PettySecretRepository;
import com.laconic.hongta.pettylink.service.PettyLinkService;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PettyLinkServiceImpl implements PettyLinkService {

    private static final Pattern TOKEN = Pattern.compile("^[A-Za-z0-9]{24}$");
    private static final Pattern ID = Pattern.compile("^[A-Za-z0-9]{1,40}$");
    private static final Pattern DATE = Pattern.compile("^(\\d{4})-(\\d{2})-(\\d{2})$");
    private static final Pattern IMG = Pattern.compile("^data:image/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$");
    private static final Set<String> CATS = Set.of(
            "วัสดุสิ้นเปลือง · 耗材", "ค่าน้ำมัน / เดินทาง · 油费/交通", "ค่าส่งของ / พัสดุ · 快递运费",
            "ค่าอาหาร / รับรอง · 餐费/招待", "ซ่อมบำรุง · 维修", "ค่าใช้จ่ายสำนักงาน · 办公费用", "อื่น ๆ · 其他");
    private static final Set<String> DOCS = Set.of("full", "abbr", "rcpt", "none", "later");
    private static final Set<String> WEAK = Set.of("123456", "654321", "012345", "543210", "123123", "112233");
    private static final List<String> PUBLIC = List.of(
            "no", "status", "name", "dept", "createdIso", "createdDate", "what", "where", "how", "why", "cat",
            "needDate", "reqAmount", "docType", "docDue", "docVendor", "payTo", "payToText", "itemFiles",
            "quoteFiles", "otherFiles", "headBy", "headAt", "headVia", "ownerBy", "ownerAt", "rejectStage",
            "rejectReason", "rejectBy", "rejectAt", "cancelReason", "cancelBy", "cancelAt", "paidAmount",
            "paidDate", "paySlip", "clearDue", "docsDone", "actualAmount", "actualDocType", "taxNo", "taxCheck",
            "vatBase", "vat", "billFiles", "docPending", "changeAmount", "changeSlip", "changeBack", "changeOkAt",
            "changeRejectReason", "diffAmount", "diffPaid", "diffPaidDate", "diffSlip", "diffApprovedBy",
            "diffApprovedAt", "diffRejected", "diffRejectReason", "diffRejectBy", "diffRejectAt",
            "clearSubmittedAt", "clearedAt", "revCount", "reimbursed", "viaLink", "ownerRejectReason",
            "ownerRejectBy", "ownerRejectAt");
    private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {
    };

    private final StoreRepository store;
    private final PettySecretRepository secrets;
    private final ObjectMapper json;
    private final SecureRandom random = new SecureRandom();

    public PettyLinkServiceImpl(StoreRepository store, PettySecretRepository secrets, ObjectMapper json) {
        this.store = store;
        this.secrets = secrets;
        this.json = json;
    }

    @Override
    @Transactional
    public Map<String, Object> handle(Map<String, Object> request) {
        Map<String, Object> body = request == null ? Map.of() : request;
        String action = body.get("action") instanceof String text ? text : "";
        Map<String, Object> link = loadLink(body.get("token"));
        String token = String.valueOf(body.get("token"));
        return switch (action) {
            case "get" -> actGet(token, link);
            case "shot" -> actShot(token, link, body);
            case "submit" -> actSubmit(token, link, body);
            case "resubmit" -> actResubmit(token, link, body);
            case "cancel" -> actCancel(token, link, body);
            case "clear" -> actClear(token, link, body);
            case "setPin" -> actSetPin(token, link, body);
            case "approve" -> actDecide(token, link, body, false);
            case "reject" -> actDecide(token, link, body, true);
            default -> throw new BusinessException("คำสั่งไม่ถูกต้อง · 无效指令");
        };
    }

    private Map<String, Object> actGet(String token, Map<String, Object> link) {
        Map<String, Object> cfg = loadCfg();
        if ("request".equals(link.get("kind"))) {
            String approver = "คุณเจสซี่ / คุณพอล";
            String aid = String.valueOf(link.getOrDefault("approverLinkId", ""));
            if (TOKEN.matcher(aid).matches()) {
                store.find("pettyLinks", aid).map(this::read).filter(row -> row.get("name") != null)
                        .ifPresent(row -> { });
                var other = store.find("pettyLinks", aid).map(this::read);
                if (other.isPresent() && other.get().get("name") != null) {
                    approver = String.valueOf(other.get().get("name"));
                }
            }
            String name = approver;
            List<Map<String, Object>> requests = all("pettyCash").stream()
                    .filter(row -> token.equals(String.valueOf(row.get("linkId"))))
                    .sorted((a, b) -> String.valueOf(b.getOrDefault("createdIso", "")).compareTo(String.valueOf(a.getOrDefault("createdIso", ""))))
                    .limit(200).map(row -> pub(String.valueOf(row.get("id")), row, null)).toList();
            return Map.of("link", Map.of("kind", "request", "name", nameOf(link), "dept", String.valueOf(link.getOrDefault("dept", "")),
                    "approverName", name, "needPin", false, "bank", String.valueOf(link.getOrDefault("bank", ""))), "cfg", cfg, "requests", requests);
        }
        PettySecret secret = secrets.find(token).orElse(null);
        boolean needPin = needPin(link, secret);
        List<Map<String, Object>> rows = all("pettyCash").stream().filter(row ->
                token.equals(String.valueOf(row.get("approverLinkId"))) || token.equals(String.valueOf(row.get("headLinkId")))
                        || token.equals(String.valueOf(row.get("diffApprovedLinkId")))).toList();
        List<Map<String, Object>> requests = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            boolean pending = token.equals(String.valueOf(row.get("approverLinkId")))
                    && ("head".equals(row.get("status")) || "diffHead".equals(row.get("status")));
            requests.add(pub(String.valueOf(row.get("id")), row, Map.of("pending", pending)));
        }
        String locked = secret != null && secret.lockedUntil() != null && secret.lockedUntil().compareTo(Instant.now().toString()) > 0
                ? secret.lockedUntil() : "";
        return Map.of("link", Map.of("kind", "approve", "name", nameOf(link), "dept", String.valueOf(link.getOrDefault("dept", "")),
                "approverName", "", "needPin", needPin, "bank", "", "lockedUntil", locked), "cfg", cfg, "requests", requests);
    }

    private Map<String, Object> actShot(String token, Map<String, Object> link, Map<String, Object> body) {
        String id = idArg(body.get("id"));
        Map<String, Object> shot = store.find("pettyShots", id).map(this::read).orElseThrow(() -> new NotFoundException("ไม่พบรูปนี้ หรือไม่มีสิทธิ์ดู · 找不到图片或无权查看"));
        boolean ok = token.equals(String.valueOf(shot.get("linkId")));
        if (!ok && "approve".equals(link.get("kind"))) {
            Object reqId = shot.get("reqId");
            if (reqId instanceof String text && ID.matcher(text).matches()) {
                Map<String, Object> req = store.find("pettyCash", text).map(this::read).orElse(Map.of());
                ok = token.equals(String.valueOf(req.get("approverLinkId"))) || token.equals(String.valueOf(req.get("headLinkId")))
                        || token.equals(String.valueOf(req.get("diffApprovedLinkId")));
            }
        }
        if (!ok) {
            throw new ForbiddenException("ไม่พบรูปนี้ หรือไม่มีสิทธิ์ดู · 找不到图片或无权查看");
        }
        return Map.of("dataUrl", String.valueOf(shot.getOrDefault("dataUrl", "")));
    }

    private Map<String, Object> actSubmit(String token, Map<String, Object> link, Map<String, Object> body) {
        needKind(link, "request");
        Map<String, Object> fields = readFields(body);
        Map<String, List<String>> images = images(body.get("images"), List.of("item", "quote", "other"));
        String today = LocalDate.now(ZoneOffset.ofHours(7)).toString();
        long todayCount = all("pettyCash").stream().filter(row -> token.equals(String.valueOf(row.get("linkId"))) && today.equals(row.get("createdDate"))).count();
        if (todayCount >= 20) {
            throw new BusinessException("วันนี้ส่งใบครบ 20 ใบแล้ว ติดต่อฝ่ายบัญชี · 今天已提交20张, 请联系财务");
        }
        String id = store.nextKey("pettyCash");
        Map<String, List<String>> refs = writeShots(token, id, images);
        String no = nextNo();
        String now = Instant.now().toString();
        Map<String, Object> doc = new LinkedHashMap<>(fields);
        doc.put("itemFiles", refs.get("item"));
        doc.put("quoteFiles", refs.get("quote"));
        doc.put("otherFiles", refs.get("other"));
        doc.put("status", "head");
        doc.put("no", no);
        doc.put("uid", "link:" + token);
        doc.put("linkId", token);
        doc.put("viaLink", true);
        doc.put("approverLinkId", String.valueOf(link.getOrDefault("approverLinkId", "")));
        doc.put("name", nameOf(link));
        doc.put("dept", String.valueOf(link.getOrDefault("dept", "")));
        doc.put("createdIso", now);
        doc.put("createdDate", today);
        doc.put("log", List.of(Map.of("act", "create", "by", nameOf(link), "at", now, "note", "ผ่านลิงก์ · 通过链接")));
        save("pettyCash", id, doc);
        Map<String, Object> linkUpdate = new LinkedHashMap<>(link);
        linkUpdate.put("bank", fields.get("payToText"));
        save("pettyLinks", token, linkUpdate);
        return Map.of("id", id, "no", no);
    }

    private Map<String, Object> actResubmit(String token, Map<String, Object> link, Map<String, Object> body) {
        needKind(link, "request");
        String id = idArg(body.get("reqId"));
        Map<String, Object> fields = readFields(body);
        Map<String, Object> row = own(token, id);
        if (!"head".equals(row.get("status")) && !"rejected".equals(row.get("status"))) {
            throw new BusinessException("ใบนี้แก้ไม่ได้แล้ว · 此单不能再改");
        }
        Map<String, List<String>> images = images(body.get("images"), List.of("item", "quote", "other"));
        Map<String, List<String>> refs = writeShots(token, id, images);
        row.putAll(fields);
        row.put("itemFiles", join(row.get("itemFiles"), refs.get("item")));
        row.put("quoteFiles", join(row.get("quoteFiles"), refs.get("quote")));
        row.put("otherFiles", join(row.get("otherFiles"), refs.get("other")));
        row.put("status", "head");
        row.put("approverLinkId", String.valueOf(link.getOrDefault("approverLinkId", "")));
        addLog(row, "resubmit", nameOf(link), "ผ่านลิงก์ · 通过链接");
        save("pettyCash", id, row);
        return Map.of("ok", true, "id", id, "no", String.valueOf(row.getOrDefault("no", "")));
    }

    private Map<String, Object> actCancel(String token, Map<String, Object> link, Map<String, Object> body) {
        needKind(link, "request");
        String id = idArg(body.get("reqId"));
        String reason = txt(body.get("reason"), "เหตุผลที่ยกเลิก", "取消原因", true, 500);
        Map<String, Object> row = own(token, id);
        if (!"head".equals(row.get("status")) && !"rejected".equals(row.get("status"))) {
            throw new BusinessException("ใบนี้ยกเลิกไม่ได้แล้ว · 此单不能取消");
        }
        row.put("status", "cancelled");
        row.put("cancelReason", reason);
        row.put("cancelBy", nameOf(link));
        row.put("cancelAt", Instant.now().toString());
        addLog(row, "cancel", nameOf(link), reason);
        save("pettyCash", id, row);
        return Map.of("ok", true, "status", "cancelled");
    }

    private Map<String, Object> actClear(String token, Map<String, Object> link, Map<String, Object> body) {
        needKind(link, "request");
        String id = idArg(body.get("reqId"));
        double real = amount(body.get("actualAmount"), "ยอดที่ใช้จริง", "实际花费");
        String docType = txt(body.get("actualDocType"), "เอกสารที่ได้จริง", "实际票据", true, 10);
        if (!DOCS.contains(docType)) {
            throw new BusinessException("เลือกเอกสารที่ได้จริง · 请选择实际票据");
        }
        Map<String, Object> row = own(token, id);
        if (!"clear".equals(row.get("status"))) {
            throw new BusinessException("ใบนี้ยังไม่ถึงขั้นเคลียร์ · 未到核销步骤");
        }
        double paid = num(row.get("paidAmount"));
        double change = round(paid - real);
        double diff = round(real - paid);
        Map<String, List<String>> images = images(body.get("images"), List.of("bill", "change"));
        if (!"later".equals(docType) && strings(row.get("billFiles")).isEmpty() && images.get("bill").isEmpty()) {
            throw new BusinessException("แนบรูปบิลจริงก่อน · 请上传实际票据");
        }
        if (change > 0 && images.get("change").isEmpty()) {
            throw new BusinessException("แนบสลิปคืนเงินทอนก่อน · 请上传退款回单");
        }
        Map<String, List<String>> refs = writeShots(token, id, images);
        String status = change > 0 ? "change" : diff > 0 ? "diffHead" : "cleared";
        row.put("actualAmount", real);
        row.put("actualDocType", docType);
        row.put("billFiles", join(row.get("billFiles"), refs.get("bill")));
        row.put("changeAmount", Math.max(change, 0));
        row.put("changeSlip", join(row.get("changeSlip"), refs.get("change")));
        row.put("diffAmount", Math.max(diff, 0));
        row.put("status", status);
        row.put("clearSubmittedAt", Instant.now().toString());
        if ("cleared".equals(status)) {
            row.put("clearedAt", Instant.now().toString());
        }
        addLog(row, "clear", nameOf(link), "ผ่านลิงก์ · 通过链接");
        save("pettyCash", id, row);
        return Map.of("ok", true, "status", status, "changeAmount", row.get("changeAmount"), "diffAmount", row.get("diffAmount"));
    }

    private Map<String, Object> actSetPin(String token, Map<String, Object> link, Map<String, Object> body) {
        needKind(link, "approve");
        String pin = pin(body.get("pin"));
        if (pin.chars().distinct().count() == 1 || WEAK.contains(pin)) {
            throw new BusinessException("PIN นี้เดาง่ายเกินไป ตั้งใหม่ · PIN太简单, 请换一个");
        }
        PettySecret current = secrets.find(token).orElse(null);
        if (!needPin(link, current)) {
            throw new BusinessException("ตั้ง PIN ไว้แล้ว ถ้าลืม ให้ติดต่อฝ่ายบัญชีเพื่อรีเซ็ต · PIN已设置, 忘记请联系财务重置");
        }
        byte[] saltBytes = new byte[16];
        random.nextBytes(saltBytes);
        String salt = HexFormat.of().formatHex(saltBytes);
        secrets.save(new PettySecret(token, sha(salt + pin), salt, 0, "", Instant.now().toString(),
                link.get("pinResetAt") == null ? "" : String.valueOf(link.get("pinResetAt"))));
        return Map.of("ok", true);
    }

    private Map<String, Object> actDecide(String token, Map<String, Object> link, Map<String, Object> body, boolean reject) {
        needKind(link, "approve");
        String id = idArg(body.get("reqId"));
        String reason = txt(body.get("reason"), reject ? "เหตุผลที่ตีกลับ" : "หมายเหตุ", reject ? "退回原因" : "备注", reject, 500);
        verifyPin(token, link, pin(body.get("pin")));
        Map<String, Object> row = store.find("pettyCash", id).map(this::read).orElseThrow(() -> new NotFoundException("ไม่พบใบนี้ หรือไม่ได้อยู่ในความดูแลของคุณ · 找不到此单或不归你审批"));
        if (!token.equals(String.valueOf(row.get("approverLinkId"))) || (!"head".equals(row.get("status")) && !"diffHead".equals(row.get("status")))) {
            throw new BusinessException("ใบนี้มีคนกดไปแล้ว หรือสถานะเปลี่ยนแล้ว · 此单已处理或状态已变");
        }
        String now = Instant.now().toString();
        String by = nameOf(link) + " (ลิงก์)";
        String status;
        if (!reject && "head".equals(row.get("status"))) {
            double cap = num(loadCfg().get("capAmount"));
            status = cap > 0 && num(row.get("reqAmount")) > cap ? "owner" : "pay";
            row.put("headBy", by);
            row.put("headAt", now);
        } else if (!reject) {
            status = "diff";
            row.put("diffApprovedBy", by);
            row.put("diffApprovedAt", now);
        } else if ("head".equals(row.get("status"))) {
            status = "rejected";
            row.put("rejectReason", reason);
            row.put("rejectBy", by);
            row.put("rejectAt", now);
        } else {
            status = "cleared";
            row.put("diffRejected", true);
            row.put("diffRejectReason", reason);
            row.put("clearedAt", now);
        }
        row.put("status", status);
        addLog(row, (reject ? "reject:" : "approve:") + status, by, reason);
        save("pettyCash", id, row);
        return Map.of("ok", true, "status", status);
    }

    private void verifyPin(String token, Map<String, Object> link, String pin) {
        PettySecret secret = secrets.find(token).orElse(null);
        if (needPin(link, secret)) {
            throw new BusinessException("ยังไม่ได้ตั้ง PIN หรือ PIN ถูกรีเซ็ต ตั้ง PIN ก่อน · 请先设置PIN");
        }
        if (secret.lockedUntil() != null && !secret.lockedUntil().isBlank() && secret.lockedUntil().compareTo(Instant.now().toString()) > 0) {
            throw new BusinessException("ใส่ PIN ผิดหลายครั้ง ล็อกไว้ · PIN错误次数过多");
        }
        if (sha(secret.salt() + pin).equalsIgnoreCase(secret.pinHash())) {
            if (secret.failCount() > 0) {
                secrets.save(new PettySecret(token, secret.pinHash(), secret.salt(), 0, "", secret.setAt(), secret.resetAck()));
            }
            return;
        }
        int fails = secret.failCount() + 1;
        if (fails >= 5) {
            secrets.save(new PettySecret(token, secret.pinHash(), secret.salt(), 0, Instant.now().plusSeconds(15 * 60).toString(), secret.setAt(), secret.resetAck()));
            throw new BusinessException("ใส่ PIN ผิด 5 ครั้ง ล็อก 15 นาที · PIN连错5次, 锁定15分钟");
        }
        secrets.save(new PettySecret(token, secret.pinHash(), secret.salt(), fails, "", secret.setAt(), secret.resetAck()));
        throw new ForbiddenException("PIN ไม่ถูกต้อง เหลืออีก " + (5 - fails) + " ครั้งก่อนถูกล็อก 15 นาที · PIN错误");
    }

    private Map<String, Object> loadLink(Object token) {
        if (!(token instanceof String text) || !TOKEN.matcher(text).matches()) {
            throw new ForbiddenException("ลิงก์นี้ใช้ไม่ได้แล้ว ติดต่อฝ่ายบัญชี · 链接已失效, 请联系财务");
        }
        Map<String, Object> link = store.find("pettyLinks", text).map(this::read)
                .orElseThrow(() -> new ForbiddenException("ลิงก์นี้ใช้ไม่ได้แล้ว ติดต่อฝ่ายบัญชี · 链接已失效, 请联系财务"));
        Object active = link.get("active");
        boolean on = Boolean.TRUE.equals(active) || "true".equals(active) || "Y".equals(active);
        String kind = String.valueOf(link.get("kind"));
        if (!on || (!"request".equals(kind) && !"approve".equals(kind))) {
            throw new ForbiddenException("ลิงก์นี้ใช้ไม่ได้แล้ว ติดต่อฝ่ายบัญชี · 链接已失效, 请联系财务");
        }
        return link;
    }

    private void needKind(Map<String, Object> link, String kind) {
        if (!kind.equals(link.get("kind"))) {
            throw new ForbiddenException("ลิงก์นี้ทำรายการนี้ไม่ได้ · 此链接不能执行此操作");
        }
    }

    private Map<String, Object> loadCfg() {
        Map<String, Object> cfg = store.find("pettyConfig", "main").map(this::read).orElse(Map.of());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("capAmount", cfg.containsKey("capAmount") ? num(cfg.get("capAmount")) : 3000);
        out.put("clearDays", num(cfg.get("clearDays")) > 0 ? num(cfg.get("clearDays")) : 7);
        out.put("overTol", cfg.containsKey("overTol") ? num(cfg.get("overTol")) : 200);
        return out;
    }

    private Map<String, Object> own(String token, String id) {
        Map<String, Object> row = store.find("pettyCash", id).map(this::read)
                .orElseThrow(() -> new NotFoundException("ไม่พบใบนี้ หรือไม่ใช่ใบของลิงก์นี้ · 找不到此单或不属于此链接"));
        if (!token.equals(String.valueOf(row.get("linkId")))) {
            throw new NotFoundException("ไม่พบใบนี้ หรือไม่ใช่ใบของลิงก์นี้ · 找不到此单或不属于此链接");
        }
        return row;
    }

    private String nextNo() {
        Map<String, Object> counter = store.find("pettyConfig", "counter").map(this::read).orElse(new LinkedHashMap<>());
        String yy = String.format("%02d", (LocalDate.now(ZoneOffset.ofHours(7)).getYear() + 543) % 100);
        int next = yy.equals(String.valueOf(counter.get("yy"))) ? (int) num(counter.get("seq")) + 1 : 1;
        counter.put("yy", yy);
        counter.put("seq", next);
        save("pettyConfig", "counter", counter);
        return "PC" + yy + "-" + String.format("%04d", next);
    }

    private Map<String, List<String>> writeShots(String token, String reqId, Map<String, List<String>> images) {
        Map<String, List<String>> refs = new LinkedHashMap<>();
        for (Map.Entry<String, List<String>> entry : images.entrySet()) {
            List<String> ids = new ArrayList<>();
            for (String dataUrl : entry.getValue()) {
                String id = store.nextKey("pettyShots");
                save("pettyShots", id, Map.of("dataUrl", dataUrl, "linkId", token, "reqId", reqId, "kind", entry.getKey(), "at", Instant.now().toString()));
                ids.add("pshot:" + id);
            }
            refs.put(entry.getKey(), ids);
        }
        return refs;
    }

    private Map<String, Object> readFields(Map<String, Object> body) {
        String cat = txt(body.get("cat"), "หมวดค่าใช้จ่าย", "费用类别", false, 100);
        if (!cat.isBlank() && !CATS.contains(cat)) {
            throw new BusinessException("หมวดค่าใช้จ่ายไม่ถูกต้อง · 费用类别无效");
        }
        String docType = txt(body.get("docType"), "ประเภทเอกสาร", "票据类型", true, 10);
        if (!DOCS.contains(docType)) {
            throw new BusinessException("เลือกว่าร้านจะให้เอกสารแบบไหน · 请选择票据类型");
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("what", txt(body.get("what"), "เบิกค่าอะไร", "申请事项", true, 500));
        fields.put("where", txt(body.get("where"), "ใช้ที่ไหน", "使用地点", true, 500));
        fields.put("how", txt(body.get("how"), "ใช้ยังไง", "使用说明", true, 500));
        fields.put("why", txt(body.get("why"), "เพื่ออะไร", "用途", true, 500));
        fields.put("cat", cat);
        fields.put("needDate", date(body.get("needDate"), "วันที่ต้องใช้เงิน", "用款日期"));
        fields.put("reqAmount", amount(body.get("reqAmount"), "จำนวนเงินที่ขอ", "申请金额"));
        fields.put("docType", docType);
        fields.put("docDue", "later".equals(docType) ? date(body.get("docDue"), "วันที่ร้านจะให้เอกสาร", "补票日期") : "");
        fields.put("docVendor", "later".equals(docType) ? txt(body.get("docVendor"), "ชื่อร้าน", "商家", false, 200) : "");
        fields.put("payTo", "other");
        fields.put("payToText", txt(body.get("payToText"), "บัญชีที่ให้โอนเข้า", "收款账户", true, 300));
        return fields;
    }

    private Map<String, Object> pub(String id, Map<String, Object> row, Map<String, Object> extra) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", id);
        for (String key : PUBLIC) {
            if (row.containsKey(key)) {
                out.put(key, row.get(key));
            }
        }
        if (extra != null) {
            out.putAll(extra);
        }
        return out;
    }

    private List<Map<String, Object>> all(String collection) {
        return store.list(collection, 1, 5000).stream().map(this::read).toList();
    }

    private Map<String, Object> read(StoredDoc doc) {
        try {
            Map<String, Object> data = doc.body() == null ? new LinkedHashMap<>() : new LinkedHashMap<>(json.readValue(doc.body(), MAP));
            data.put("id", doc.docKey());
            return data;
        } catch (Exception exception) {
            return new LinkedHashMap<>(Map.of("id", doc.docKey()));
        }
    }

    private void save(String collection, String id, Map<String, Object> data) {
        try {
            Map<String, Object> copy = new LinkedHashMap<>(data);
            copy.put("id", id);
            store.save(collection, id, json.writeValueAsString(copy), "petty-link");
        } catch (Exception exception) {
            throw new BusinessException("ระบบขัดข้อง ลองใหม่อีกครั้ง · 系统出错, 请重试");
        }
    }

    private static void addLog(Map<String, Object> row, String act, String by, String note) {
        List<Object> log = new ArrayList<>();
        if (row.get("log") instanceof List<?> existing) {
            log.addAll(existing);
        }
        log.add(Map.of("act", act, "by", by, "at", Instant.now().toString(), "note", note == null ? "" : note));
        row.put("log", log);
    }

    private static List<String> join(Object current, List<String> added) {
        List<String> out = new ArrayList<>(strings(current));
        if (added != null) {
            out.addAll(added);
        }
        return out;
    }

    private static List<String> strings(Object value) {
        List<String> out = new ArrayList<>();
        if (value instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof String text && !text.isBlank()) {
                    out.add(text);
                }
            }
        }
        return out;
    }

    private static boolean needPin(Map<String, Object> link, PettySecret secret) {
        if (secret == null || secret.pinHash() == null || secret.salt() == null || secret.pinHash().isBlank()) {
            return true;
        }
        String reset = link.get("pinResetAt") == null ? "" : String.valueOf(link.get("pinResetAt"));
        return !reset.isBlank() && reset.compareTo(secret.setAt() == null ? "" : secret.setAt()) > 0 && !reset.equals(secret.resetAck());
    }

    private static String nameOf(Map<String, Object> link) {
        String name = String.valueOf(link.getOrDefault("name", ""));
        return name.length() > 120 ? name.substring(0, 120) : name;
    }

    private static String txt(Object value, String th, String zh, boolean required, int max) {
        if (value != null && !(value instanceof String) && !(value instanceof Number)) {
            throw new BusinessException(th + ": รูปแบบไม่ถูกต้อง · " + zh + "格式错误");
        }
        String text = value == null ? "" : String.valueOf(value).trim();
        if (text.length() > max) {
            throw new BusinessException(th + ": ยาวเกิน " + max + " ตัวอักษร · " + zh + "超过" + max + "字");
        }
        if (required && text.isBlank()) {
            throw new BusinessException("กรอก「" + th + "」ด้วย · 请填写「" + zh + "」");
        }
        return text;
    }

    private static String date(Object value, String th, String zh) {
        String text = txt(value, th, zh, true, 10);
        if (!DATE.matcher(text).matches()) {
            throw new BusinessException(th + ": วันที่ไม่ถูกต้อง (YYYY-MM-DD) · " + zh + "日期格式错误");
        }
        return text;
    }

    private static double amount(Object value, String th, String zh) {
        double number = num(value);
        if (!(number > 0)) {
            throw new BusinessException("ใส่" + th + " (มากกว่า 0) · 请填写" + zh + "(大于0)");
        }
        return number;
    }

    private static String idArg(Object value) {
        if (!(value instanceof String text) || !ID.matcher(text).matches()) {
            throw new BusinessException("รหัสใบไม่ถูกต้อง · 单据编号无效");
        }
        return text;
    }

    private static String pin(Object value) {
        if (!(value instanceof String text) || !text.matches("\\d{6}")) {
            throw new BusinessException("PIN ต้องเป็นตัวเลข 6 หลัก · PIN须为6位数字");
        }
        return text;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, List<String>> images(Object value, List<String> kinds) {
        Map<String, Object> source = value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
        Map<String, List<String>> out = new LinkedHashMap<>();
        int total = 0;
        for (String kind : kinds) {
            List<String> urls = new ArrayList<>();
            Object raw = source.get(kind);
            if (raw instanceof List<?> list) {
                for (Object item : list) {
                    if (!(item instanceof String text) || text.length() >= 950000 || !IMG.matcher(text).matches()) {
                        throw new BusinessException("รูปไม่ถูกต้องหรือใหญ่เกินไป ลองแนบใหม่ · 图片格式错误或过大, 请重新上传");
                    }
                    urls.add(text);
                }
            }
            total += urls.size();
            out.put(kind, urls);
        }
        if (total > 8) {
            throw new BusinessException("แนบรูปได้ไม่เกิน 8 รูปต่อครั้ง · 每次最多8张图");
        }
        return out;
    }

    private static double num(Object value) {
        if (value instanceof Number number) {
            return Math.round(number.doubleValue() * 100.0) / 100.0;
        }
        if (value == null) {
            return 0;
        }
        try {
            return Math.round(Double.parseDouble(String.valueOf(value).replaceAll("[,\\s฿]", "")) * 100.0) / 100.0;
        } catch (NumberFormatException exception) {
            return 0;
        }
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    private static String sha(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }
}
