package com.laconic.hongta.common;

import java.util.Set;

public record HongtaPrincipal(
        long userId,
        String email,
        String displayName,
        String department,
        String extraDepts,
        String roleCode,
        String positionKey,
        boolean paul,
        Set<String> pages,
        Set<String> caps
) {

    public boolean admin() {
        return "admin".equalsIgnoreCase(roleCode);
    }

    public boolean hasCap(String cap) {
        if (admin() || caps.contains(cap)) {
            return true;
        }
        return "editAmount".equals(cap)
                && (paul || "exec".equalsIgnoreCase(positionKey) || "accounting".equalsIgnoreCase(positionKey));
    }

    public boolean hasPage(String page) {
        return admin() || caps.contains("viewAllPages") || pages.contains(page);
    }

    public boolean inDept(String dept) {
        if (dept == null || dept.isBlank()) {
            return false;
        }
        if (dept.equals(department)) {
            return true;
        }
        if (extraDepts == null || extraDepts.isBlank()) {
            return false;
        }
        for (String item : extraDepts.split(",")) {
            if (dept.equals(item.trim())) {
                return true;
            }
        }
        return false;
    }
}
