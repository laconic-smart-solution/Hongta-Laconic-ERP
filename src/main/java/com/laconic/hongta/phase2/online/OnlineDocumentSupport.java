package com.laconic.hongta.phase2.online;

import com.laconic.hongta.common.BusinessException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Port of shared/online-documents.js number + totals helpers. */
public final class OnlineDocumentSupport {

    private static final Pattern PREFIX = Pattern.compile("^(QT|SO)[0-9]{2,4}$");

    private OnlineDocumentSupport() {
    }

    public static Map<String, Object> validateNumberConfig(String kind, Map<String, Object> cfg) {
        if (!("QT".equals(kind) || "SO".equals(kind)) || cfg == null) {
            throw new BusinessException("ระบุคำนำหน้าเต็ม เช่น QT69 หรือ SO69 ตาม Express");
        }
        String prefix = str(cfg.get("prefix"));
        if (!PREFIX.matcher(prefix).matches() || !prefix.startsWith(kind)) {
            throw new BusinessException("ระบุคำนำหน้าเต็ม เช่น QT69 หรือ SO69 ตาม Express");
        }
        String from = str(cfg.get("from"));
        String to = str(cfg.get("to"));
        if (!isDate(from) || !isDate(to) || from.compareTo(to) > 0) {
            throw new BusinessException("ระบุช่วงวันที่ใช้เลขให้ถูกต้อง");
        }
        int last = intVal(cfg.get("last"));
        if (last < 0 || last >= 99999) {
            throw new BusinessException("เลขล่าสุดต้องเป็นจำนวนเต็ม 0–99998");
        }
        return cfg;
    }

    public static Map<String, Object> nextDocumentNumber(String kind, Map<String, Object> cfg, int counter, String today) {
        validateNumberConfig(kind, cfg);
        String from = str(cfg.get("from"));
        String to = str(cfg.get("to"));
        if (today.compareTo(from) < 0 || today.compareTo(to) > 0) {
            throw new BusinessException("ยังไม่เปิดใช้เลขช่วงนี้ หรือหมดช่วงแล้ว ให้ผู้ดูแลยืนยันเลขกับ Express ใหม่");
        }
        int last = Math.max(intVal(cfg.get("last")), counter);
        if (last >= 99999) {
            throw new BusinessException("เลขรันเต็มหรือผิดรูปแบบ ให้ผู้ดูแลตรวจสอบ");
        }
        int sequence = last + 1;
        String number = str(cfg.get("prefix")) + String.format("%05d", sequence);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("number", number);
        out.put("sequence", sequence);
        return out;
    }

    public static Map<String, Object> quoteTotals(List<?> items, double discount, boolean noVat) {
        if (items == null || items.isEmpty()) {
            throw new BusinessException("กรุณาเพิ่มรายการสินค้า");
        }
        List<Map<String, Object>> lines = new ArrayList<>();
        BigDecimal gross = BigDecimal.ZERO;
        for (Object row : items) {
            Map<String, Object> x = asMap(row);
            if (truthy(x.get("crOnly"))) {
                continue;
            }
            String desc = str(x.get("desc"));
            double qty = dbl(x.get("qty"));
            double price = dbl(x.get("price"));
            if (desc.isEmpty() || !(qty > 0) || price < 0) {
                throw new BusinessException("ตรวจรายละเอียด จำนวน และราคาของแต่ละรายการ");
            }
            BigDecimal amount = BigDecimal.valueOf(qty).multiply(BigDecimal.valueOf(price)).setScale(2, RoundingMode.HALF_UP);
            Map<String, Object> line = new LinkedHashMap<>();
            line.put("code", str(x.get("code")));
            line.put("desc", desc);
            line.put("size", str(x.get("size")));
            line.put("qty", qty);
            line.put("unit", str(x.get("unit")));
            line.put("price", price);
            line.put("amount", amount.doubleValue());
            line.put("note", str(x.get("note")));
            lines.add(line);
            gross = gross.add(amount);
        }
        if (lines.isEmpty()) {
            throw new BusinessException("กรุณาเพิ่มรายการสินค้า");
        }
        if (discount < 0 || discount > gross.doubleValue()) {
            throw new BusinessException("ส่วนลดต้องอยู่ระหว่าง 0 ถึงยอดรวม");
        }
        BigDecimal discountBd = BigDecimal.valueOf(discount).setScale(2, RoundingMode.HALF_UP);
        BigDecimal net = gross.subtract(discountBd);
        BigDecimal vat = noVat ? BigDecimal.ZERO : net.multiply(BigDecimal.valueOf(0.07)).setScale(2, RoundingMode.HALF_UP);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("lines", lines);
        out.put("gross", gross.doubleValue());
        out.put("discount", discountBd.doubleValue());
        out.put("vat", vat.doubleValue());
        out.put("total", net.add(vat).setScale(2, RoundingMode.HALF_UP).doubleValue());
        out.put("noVat", noVat);
        return out;
    }

    private static boolean isDate(String value) {
        try {
            LocalDate.parse(value);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private static Map<String, Object> asMap(Object value) {
        if (value instanceof Map<?, ?> map) {
            Map<String, Object> out = new LinkedHashMap<>();
            for (Map.Entry<?, ?> e : map.entrySet()) {
                out.put(String.valueOf(e.getKey()), e.getValue());
            }
            return out;
        }
        return new LinkedHashMap<>();
    }

    private static boolean truthy(Object value) {
        return value instanceof Boolean b ? b : value != null && !"false".equalsIgnoreCase(String.valueOf(value));
    }

    private static String str(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private static int intVal(Object value) {
        try {
            return Integer.parseInt(String.valueOf(value));
        } catch (Exception ex) {
            return -1;
        }
    }

    private static double dbl(Object value) {
        try {
            return Double.parseDouble(String.valueOf(value));
        } catch (Exception ex) {
            return Double.NaN;
        }
    }
}
