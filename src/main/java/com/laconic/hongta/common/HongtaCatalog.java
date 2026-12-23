package com.laconic.hongta.common;

import java.util.List;

public final class HongtaCatalog {

    public static final List<String> PAGES = List.of(
            "dashboard", "outstanding", "workpath", "board", "list", "workflow", "issues",
            "commission", "activity", "customers", "groups", "qtrriv", "installers",
            "subcontractors", "products", "prodboard", "followups", "assistant", "productkb",
            "pricelist", "opsissues", "warehouse", "petty", "users", "support");

    public static final List<String> CAPS = List.of(
            "edit", "editAllOrders", "pinPriority", "editLockedDoc", "editInstall", "seeAmount",
            "seeCustomer", "seeGroup", "export", "print", "allowMobile", "pettyApprove",
            "create", "editData", "releaseProduction", "qc", "manageProducts", "prodOps", "floorOnly",
            "stockReceive", "stockIssue", "stockApprove", "manageInstallers", "manageCustomers",
            "acceptBilling", "enterSO", "enterPO", "editAmount", "editWorkflow", "pettyPay", "pettyDoc",
            "editDesign", "techSupport", "delete", "cancelOrder", "managePerms", "viewAllPages");

    public record Preset(
            String key,
            String label,
            String role,
            String department,
            List<String> pages,
            List<String> caps) {
    }

    public static final List<Preset> PRESETS = List.of(
            preset("sales", "พนักงานขาย", "member", "ฝ่ายขาย",
                    List.of("dashboard", "outstanding", "board", "list", "issues", "warehouse"),
                    List.of("create", "edit", "editData", "print", "seeCustomer", "seeAmount")),
            preset("sales_mgr", "ผู้จัดการฝ่ายขาย", "member", "ฝ่ายขาย",
                    List.of("dashboard", "outstanding", "board", "list", "issues", "activity", "warehouse"),
                    List.of("edit", "editData", "editAllOrders", "print", "seeCustomer", "seeAmount", "editInstall")),
            preset("purchasing", "ฝ่ายจัดซื้อ", "member", "ฝ่ายจัดซื้อ",
                    List.of("dashboard", "issues", "installers"),
                    List.of("edit", "editAllOrders", "print", "manageInstallers")),
            preset("production_mgr", "ฝ่ายผลิต - ผู้จัดการ", "member", "ฝ่ายผลิต/หน้างาน",
                    List.of("dashboard", "board", "list", "issues", "activity", "products", "warehouse"),
                    List.of("edit", "editData", "editAllOrders", "export", "print", "releaseProduction", "qc",
                            "manageProducts", "stockReceive", "stockIssue", "stockApprove")),
            preset("production_staff", "ฝ่ายผลิต - พนักงาน", "member", "ฝ่ายผลิต/หน้างาน",
                    List.of("dashboard", "board", "list", "issues", "warehouse"),
                    List.of("edit", "editAllOrders", "print", "stockReceive", "stockIssue")),
            preset("prod_floor", "ฝ่ายผลิต คนหน้างาน", "member", "ฝ่ายผลิต/หน้างาน",
                    List.of("dashboard"),
                    List.of("floorOnly", "allowMobile", "edit", "editAllOrders", "stockReceive", "stockIssue")),
            preset("accounting", "ฝ่ายบัญชี/การเงิน", "member", "ฝ่ายบัญชี",
                    List.of("dashboard", "outstanding", "board", "list", "issues", "qtrriv", "customers", "groups", "warehouse"),
                    List.of("edit", "enterSO", "enterPO", "editAmount", "editAllOrders", "print", "manageCustomers",
                            "seeCustomer", "seeGroup", "acceptBilling", "editWorkflow", "seeAmount")),
            preset("exec", "ผู้บริหาร", "member", "ผู้บริหาร",
                    List.of("dashboard", "outstanding", "board", "list", "issues", "qtrriv", "activity", "warehouse"),
                    List.of("create", "edit", "editData", "enterSO", "enterPO", "editAmount", "editAllOrders", "export", "print",
                            "manageCustomers", "seeCustomer", "seeGroup", "releaseProduction", "acceptBilling", "qc",
                            "editWorkflow", "manageInstallers", "seeAmount", "manageProducts", "stockReceive",
                            "stockIssue", "stockApprove", "pinPriority")),
            preset("readonly", "ผู้ดูอย่างเดียว", "member", "ผู้บริหาร", PAGES,
                    List.of("export", "print", "seeCustomer", "seeGroup", "seeAmount")),
            preset("it_design", "IT + ออกแบบ", "member", "ฝ่ายไอที", PAGES,
                    List.of("edit", "editDesign", "editAllOrders", "seeCustomer", "seeGroup", "techSupport")));

    private HongtaCatalog() {
    }

    private static Preset preset(String key, String label, String role, String department,
                                 List<String> pages, List<String> caps) {
        return new Preset(key, label, role, department, pages, caps);
    }

    public static Preset requirePreset(String key) {
        return PRESETS.stream()
                .filter(preset -> preset.key().equals(key))
                .findFirst()
                .orElseThrow(() -> new BusinessException("Unknown position " + key));
    }
}
