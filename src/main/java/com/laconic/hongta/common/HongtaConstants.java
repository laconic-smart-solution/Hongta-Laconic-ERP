package com.laconic.hongta.common;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Set;

public final class HongtaConstants {

    public static final BigDecimal VAT_RATE = new BigDecimal("0.07");
    public static final BigDecimal WHT_RATE = new BigDecimal("0.03");
    public static final int STUCK_WARN_DAYS = 7;
    public static final int STUCK_ALERT_DAYS = 14;
    public static final int COMMISSION_MONTHS = 3;
    public static final int WH_IDLE_DAYS = 30;

    public static final Set<String> CLOSE_STATUSES = Set.of(
            "รับชำระเรียบร้อย", "ลดหนี้", "ยกเลิก", "หนี้เสีย");

    public static final Set<String> ORDER_TYPES = Set.of("SO", "SN", "SX", "SF", "SS", "SD", "STOCK");

    public static final Set<String> STAGES = Set.of(
            "QT", "PO", "SO", "AI", "STEP", "CM", "CAPEX", "IV", "BI", "PAID",
            "SS", "SF", "SX", "SR", "DR");

    public static final Set<String> OWNER_STAGES = Set.of("QT", "SO", "AI", "CAPEX", "IV", "BI", "RE");

    public static final Set<String> DOC_SOURCE_TYPES = Set.of("QT", "SO", "IV", "CM");

    public static final Set<String> DOC_LINK_TYPES = Set.of("QT", "SO", "IV", "BI", "RE", "SR");

    public static final Map<String, Integer> STAGE_SLA = Map.of(
            "SO", 30, "STEP", 7, "CAPEX", 3, "IV", 30, "BI", 35);

    public static final Set<String> FOLLOWUP_STATUS = Set.of(
            "ยังไม่เริ่ม", "กำลังดำเนินการ", "รอลูกค้า", "รอภายใน", "ติดขัด",
            "รอดำเนินการ", "รอประชุม", "หนี้เสีย", "เสร็จแล้ว");

    public static final Set<String> PROD_STEP_KEYS = Set.of(
            "design", "diecut", "print", "laser", "edge", "B", "H", "C", "D",
            "light", "assemble", "foldedge", "flexface", "buywheel", "warehouse",
            "F", "G", "outsource", "qc", "pack");

    public static final Set<String> PETTY_STATUS = Set.of(
            "REQUESTED", "DEPT_APPROVED", "PAID", "CLEARED", "REJECTED");

    private HongtaConstants() {
    }
}
