package com.laconic.hongta.phase2.damage;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class DamageOrderSupport {

    private DamageOrderSupport() {
    }

    public static String damageYear() {
        int year = ZonedDateTime.now(ZoneId.of("Asia/Bangkok")).getYear();
        return String.valueOf(year + 543).substring(2);
    }

    public static String damageNumber(String type, String year, int sequence) {
        if (!("A".equals(type) || "B".equals(type)) || year == null || !year.matches("\\d{2}") || sequence < 1) {
            throw new BusinessException("เลขใบงานเสียไม่ถูกต้อง");
        }
        return type + year + "-" + String.format("%03d", sequence);
    }

    public static Map<String, Object> deductionPlan(long approvedCents, long appliedCents, Map<String, Object> assignment, boolean applicationExists) {
        if (approvedCents < 0 || appliedCents < 0 || appliedCents > approvedCents) {
            throw new BusinessException("มูลค่าไม่ถูกต้อง");
        }
        if (applicationExists) {
            return Map.of("applyCents", 0L, "remainingCents", approvedCents - appliedCents);
        }
        if (assignment == null
                || PrintRerouteSupport.truthy(assignment.get("paid"))
                || PrintRerouteSupport.truthy(assignment.get("settled"))
                || number(assignment.get("paidAmount")) > 0) {
            throw new BusinessException("รายการจ่ายถูกล็อกแล้ว ต้องให้บัญชีจัดการ");
        }
        long available = longVal(assignment.get("availableCents"));
        if (available < 0) {
            throw new BusinessException("ยอดค่าช่างไม่ถูกต้อง");
        }
        long apply = Math.min(approvedCents - appliedCents, available);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("applyCents", apply);
        out.put("remainingCents", approvedCents - appliedCents - apply);
        return out;
    }

    public static Map<String, Object> validateSdDeduction(
            Map<String, Object> sd, Map<String, Object> source, List<?> rows, String assignmentId) {
        String number = String.valueOf(source.getOrDefault("docNumber", "")).trim().toUpperCase();
        if (!"SD".equals(sd.get("orderType"))
                || !"installer".equals(sd.get("dmgParty"))
                || !PrintRerouteSupport.truthy(sd.get("dmgApproved"))
                || PrintRerouteSupport.truthy(sd.get("dmgDeductDone"))
                || "cancelled".equals(sd.get("status"))
                || "cancelled".equals(source.get("status"))
                || !(number.startsWith("SO") || number.startsWith("SX"))
                || !number.equals(String.valueOf(sd.getOrDefault("dmgSo", "")).trim().toUpperCase())) {
            throw new BusinessException("ตรวจสอบใบ SD และ SO/SX ต้นทาง");
        }
        List<Map<String, Object>> matches = PrintRerouteSupport.asList(rows).stream()
                .map(PrintRerouteSupport::asMap)
                .filter(row -> assignmentId.equals(String.valueOf(row.get("id"))))
                .toList();
        if (matches.size() != 1
                || !String.valueOf(sd.get("dmgInstaller")).equals(String.valueOf(matches.get(0).get("installerId")))
                || PrintRerouteSupport.truthy(matches.get(0).get("free"))) {
            throw new BusinessException("รายการค่าช่างไม่ตรงกับใบ SD");
        }
        return matches.get(0);
    }

    private static double number(Object value) {
        try {
            return Double.parseDouble(String.valueOf(value));
        } catch (Exception ex) {
            return 0;
        }
    }

    private static long longVal(Object value) {
        try {
            return Long.parseLong(String.valueOf(value));
        } catch (Exception ex) {
            return -1;
        }
    }
}
