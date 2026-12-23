package com.laconic.hongta.phase2.variation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of shared/variation-so.js */
public final class VariationSoSupport {

    private VariationSoSupport() {
    }

    public static List<Map<String, Object>> selectVariationRows(List<?> rows, List<Integer> selected) {
        if (rows == null || selected == null) {
            throw new BusinessException("รายการ SO ไม่ถูกต้อง");
        }
        List<Integer> indices = selected.stream().distinct().toList();
        if (indices.isEmpty()) {
            throw new BusinessException("เลือกรายการที่เพิ่มอย่างน้อย 1 รายการ");
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Integer index : indices) {
            if (index == null || index < 0 || index >= rows.size()) {
                throw new BusinessException("รายการที่เลือกไม่ถูกต้อง");
            }
            Map<String, Object> row = PrintRerouteSupport.asMap(rows.get(index));
            String desc = string(row.get("desc"));
            if (desc.isEmpty()) {
                throw new BusinessException("รายการที่เลือกไม่มีชื่อสินค้า");
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("sourceRow", index + 1);
            item.put("desc", desc);
            item.put("size", string(row.get("size")));
            item.put("qty", string(row.get("qty")));
            item.put("unit", string(row.get("unit")));
            out.add(item);
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> variationProductionPatch(
            Map<String, Object> project, Map<String, Object> variation, String by, String at) {
        List<Object> selected = PrintRerouteSupport.asList(variation.get("addedItems"));
        Number sign = variation.get("sign") instanceof Number n ? n : 1;
        if (sign.doubleValue() < 0 || selected.isEmpty() || variation.get("productionReleasedAt") != null) {
            return Map.of();
        }
        if ("cancelled".equals(String.valueOf(project.get("status")))
                || PrintRerouteSupport.truthy(project.get("cancelPending"))
                || PrintRerouteSupport.truthy(project.get("cancelCollect"))) {
            throw new BusinessException("งานยกเลิก/รอยกเลิก ไม่สามารถส่งผลิต");
        }
        String orderType = string(project.get("orderType"));
        if ("Stock".equals(orderType) || "SS".equals(orderType)) {
            throw new BusinessException("ประเภทงานนี้ไม่รองรับรายการเพิ่มจาก SO");
        }
        List<Object> items = PrintRerouteSupport.asList(project.get("qtItems"));
        String variationId = string(variation.get("id"));
        for (Object row : items) {
            Map<String, Object> item = PrintRerouteSupport.asMap(row);
            if (variationId.equals(string(item.get("variationId")))) {
                throw new BusinessException("รายการนี้เคยส่งผลิตแล้ว โปรดตรวจข้อมูลก่อนส่งซ้ำ");
            }
        }
        List<Object> additions = new ArrayList<>();
        Map<String, Object> soSource = PrintRerouteSupport.asMap(variation.get("soSource"));
        for (Object rowObj : selected) {
            Map<String, Object> row = PrintRerouteSupport.asMap(rowObj);
            if (string(row.get("desc")).isEmpty()) {
                throw new BusinessException("รายการเพิ่มไม่มีชื่อสินค้า");
            }
            Map<String, Object> add = new LinkedHashMap<>();
            add.put("id", "var-" + variationId + "-" + additions.size());
            add.put("desc", row.get("desc"));
            add.put("size", row.getOrDefault("size", ""));
            add.put("qty", parseQty(row.get("qty")));
            add.put("unit", row.getOrDefault("unit", ""));
            add.put("price", 0);
            add.put("amount", 0);
            add.put("prodSteps", new LinkedHashMap<>());
            add.put("extraSteps", new ArrayList<>());
            add.put("variationId", variationId);
            add.put("variationSourceRow", row.get("sourceRow"));
            add.put("variationSourceUrl", soSource.getOrDefault("url", ""));
            additions.add(add);
        }

        Map<String, Object> before = new LinkedHashMap<>();
        before.put("received", PrintRerouteSupport.truthy(project.get("productionReceived")));
        before.put("receivedAt", string(project.get("productionReceivedAt")));
        before.put("receivedBy", string(project.get("productionReceivedBy")));
        before.put("arranged", PrintRerouteSupport.truthy(project.get("productionArranged")));
        before.put("arrangedAt", string(project.get("productionArrangedAt")));
        before.put("arrangedBy", string(project.get("productionArrangedBy")));
        before.put("done", PrintRerouteSupport.truthy(project.get("productionDone")));
        before.put("manualDone", PrintRerouteSupport.truthy(project.get("prodManualDone")));
        before.put("doneAt", string(project.get("productionDoneAt")));
        before.put("doneBy", string(project.get("productionDoneBy")));
        before.put("handoffReceived", PrintRerouteSupport.truthy(project.get("prodHandoffReceived")));
        before.put("qcPassed", PrintRerouteSupport.truthy(project.get("qcPassed")));
        before.put("qcPassedBy", string(project.get("qcPassedBy")));
        before.put("qcPassedAt", string(project.get("qcPassedAt")));
        before.put("closeStatus", string(project.get("closeStatus")));
        before.put("closedDate", string(project.get("closedDate")));
        before.put("status", string(project.get("status")));
        variation.put("productionBefore", before);
        variation.put("productionReleasedAt", at);
        variation.put("productionReleasedBy", by);

        List<Object> nextItems = new ArrayList<>(items);
        nextItems.addAll(additions);

        Map<String, Object> patch = new LinkedHashMap<>();
        patch.put("qtItems", nextItems);
        patch.put("soReleased", true);
        patch.put("productionReceived", false);
        patch.put("productionArranged", false);
        patch.put("productionDone", false);
        patch.put("prodManualDone", false);
        patch.put("productionReceivedAt", "");
        patch.put("productionReceivedBy", "");
        patch.put("productionArrangedAt", "");
        patch.put("productionArrangedBy", "");
        patch.put("productionDoneAt", "");
        patch.put("productionDoneBy", "");
        patch.put("prodHandoffReceived", false);
        patch.put("productionSkipped", false);
        patch.put("noProduction", false);
        patch.put("billOnly", false);
        patch.put("qcPassed", false);
        patch.put("qcPassedBy", "");
        patch.put("qcPassedAt", "");
        patch.put("variationProductionActive", true);
        patch.put("reopenForWork", true);
        patch.put("closeStatus", "");
        patch.put("closedDate", "");
        patch.put("status", "active");
        patch.put("returnedTo", "");
        patch.put("condReturnActive", false);
        return patch;
    }

    private static double parseQty(Object value) {
        try {
            return Double.parseDouble(String.valueOf(value == null ? "0" : value).trim());
        } catch (Exception ex) {
            return 0;
        }
    }

    private static String string(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }
}
