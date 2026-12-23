package com.laconic.hongta.project.printreroute;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.laconic.hongta.common.BusinessException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Pure print-reroute rules ported from phase2 shared/print-reroute.js.
 * Routing corrections never reopen an order or change its prices.
 */
public final class PrintRerouteSupport {

    private static final ObjectMapper STAMP_MAPPER = new ObjectMapper()
            .configure(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS, true);

    private PrintRerouteSupport() {
    }

    public static String printRerouteBlock(Map<String, Object> item) {
        if (item == null) {
            return "รายการนี้ไม่ได้อยู่เส้นทางผู้รับเหมา";
        }
        Map<String, Object> outsource = asMap(item.get("outsource"));
        if (!truthy(outsource.get("active"))) {
            return "รายการนี้ไม่ได้อยู่เส้นทางผู้รับเหมา";
        }
        if (truthy(outsource.get("paid"))
                || numberGtZero(outsource.get("paidAmount"))
                || outsource.get("paidAt") != null
                || outsource.get("lastPS") != null
                || !asList(outsource.get("payments")).isEmpty()) {
            return "มีประวัติการจ่ายแล้ว ให้บัญชีตรวจสอบก่อน";
        }
        if (truthy(item.get("feeItem")) || truthy(item.get("pickStock"))) {
            return "รายการบริการหรือสต๊อกต้องตรวจสอบแยก";
        }
        Map<String, Object> oldStock = asMap(item.get("oldStock"));
        if (truthy(oldStock.get("use"))) {
            return "รายการบริการหรือสต๊อกต้องตรวจสอบแยก";
        }
        Map<String, Object> prodSteps = asMap(item.get("prodSteps"));
        for (Object stepObj : prodSteps.values()) {
            Map<String, Object> step = asMap(stepObj);
            if (step.isEmpty()) {
                continue;
            }
            if (truthy(step.get("osOut"))
                    || truthy(step.get("osSettled"))
                    || truthy(step.get("osPaid"))
                    || step.get("claimedAt") != null
                    || step.get("doneAt") != null) {
                return "มีงานหรือค่าพิมพ์ดำเนินการแล้ว ให้ตรวจรายการเดิมก่อน";
            }
        }
        return "";
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> reroutePrintItem(
            Map<String, Object> item, boolean diecut, String reason, String by, String at) {
        String blocked = printRerouteBlock(item);
        if (!blocked.isEmpty()) {
            throw new BusinessException(blocked);
        }
        if (reason == null || reason.isBlank()) {
            throw new BusinessException("ต้องระบุเหตุผล");
        }
        Map<String, Object> next = new LinkedHashMap<>(item);
        Map<String, Object> previousOutsource = new LinkedHashMap<>(asMap(item.get("outsource")));
        Map<String, Object> outsource = new LinkedHashMap<>(previousOutsource);
        outsource.put("active", false);
        next.put("outsource", outsource);

        Map<String, Object> gfx = new LinkedHashMap<>();
        gfx.put("print", true);
        gfx.put("diecut", diecut);
        next.put("gfx", gfx);

        Map<String, Object> printReroute = new LinkedHashMap<>();
        printReroute.put("active", true);
        printReroute.put("reason", reason.trim());
        printReroute.put("by", by);
        printReroute.put("at", at);
        printReroute.put("previousOutsource", previousOutsource);
        next.put("printReroute", printReroute);
        return next;
    }

    public static boolean pendingPrintReroute(Map<String, Object> item) {
        if (item == null) {
            return false;
        }
        Map<String, Object> printReroute = asMap(item.get("printReroute"));
        if (!truthy(printReroute.get("active"))) {
            return false;
        }
        Map<String, Object> outsource = asMap(item.get("outsource"));
        if (truthy(outsource.get("active"))) {
            return false;
        }
        Map<String, Object> prodSteps = asMap(item.get("prodSteps"));
        Map<String, Object> printStep = asMap(prodSteps.get("print"));
        if (printStep.get("doneAt") == null) {
            return true;
        }
        Map<String, Object> gfx = asMap(item.get("gfx"));
        if (truthy(gfx.get("diecut"))) {
            Map<String, Object> diecutStep = asMap(prodSteps.get("diecut"));
            return diecutStep.get("doneAt") == null;
        }
        return false;
    }

    public static boolean hasPendingPrintReroute(Map<String, Object> project) {
        if (project == null) {
            return false;
        }
        Object status = project.get("status");
        if (status == null) {
            status = project.get("projectStatus");
        }
        if ("cancelled".equals(String.valueOf(status))) {
            return false;
        }
        if (truthy(project.get("cancelPending"))) {
            return false;
        }
        String cancelStatus = stringOrEmpty(project.get("cancelStatus"));
        if (!cancelStatus.isEmpty() && !"N".equalsIgnoreCase(cancelStatus) && !"none".equalsIgnoreCase(cancelStatus)) {
            return false;
        }
        for (Object row : asList(project.get("qtItems"))) {
            if (pendingPrintReroute(asMap(row))) {
                return true;
            }
        }
        return false;
    }

    public static String routingStamp(Object value) {
        try {
            return STAMP_MAPPER.writeValueAsString(normalizeForStamp(value));
        } catch (Exception ex) {
            throw new BusinessException("Unable to compute routing stamp");
        }
    }

    @SuppressWarnings("unchecked")
    private static Object normalizeForStamp(Object value) {
        if (value instanceof Map<?, ?> map) {
            TreeMap<String, Object> sorted = new TreeMap<>();
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                sorted.put(String.valueOf(entry.getKey()), normalizeForStamp(entry.getValue()));
            }
            return sorted;
        }
        if (value instanceof List<?> list) {
            List<Object> out = new ArrayList<>(list.size());
            for (Object item : list) {
                out.add(normalizeForStamp(item));
            }
            return out;
        }
        return value;
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> asMap(Object value) {
        if (value instanceof Map<?, ?> map) {
            Map<String, Object> out = new LinkedHashMap<>();
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                out.put(String.valueOf(entry.getKey()), entry.getValue());
            }
            return out;
        }
        return new LinkedHashMap<>();
    }

    public static List<Object> asList(Object value) {
        if (value instanceof List<?> list) {
            return new ArrayList<>(list);
        }
        return new ArrayList<>();
    }

    public static boolean truthy(Object value) {
        if (value == null) {
            return false;
        }
        if (value instanceof Boolean b) {
            return b;
        }
        if (value instanceof Number n) {
            return n.doubleValue() != 0d;
        }
        String text = String.valueOf(value).trim();
        return !text.isEmpty()
                && !"false".equalsIgnoreCase(text)
                && !"0".equals(text)
                && !"N".equalsIgnoreCase(text)
                && !"null".equalsIgnoreCase(text);
    }

    private static boolean numberGtZero(Object value) {
        if (value == null) {
            return false;
        }
        try {
            return new BigDecimal(String.valueOf(value)).compareTo(BigDecimal.ZERO) > 0;
        } catch (Exception ex) {
            return false;
        }
    }

    private static String stringOrEmpty(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }
}
