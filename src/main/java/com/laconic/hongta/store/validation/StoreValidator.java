package com.laconic.hongta.store.validation;

import com.laconic.hongta.common.BusinessException;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class StoreValidator {

    public static final Set<String> COLLECTIONS = Set.of(
            "projects", "job-extras", "customers", "groups", "installers", "subcontractors", "products",
            "stockItems", "stockMovements", "stockJobs", "followups", "mailTracking", "creditNoteWait",
            "productKB", "productKBAsks", "priceItems", "activityLog", "supportTickets", "qrJobs",
            "osShots", "mobileUsage", "pettyCash", "pettyLedger", "pettyBatches", "pettyLinks",
            "pettyConfig", "pettyShots", "lumiKB", "lumiLog", "lumiAsks", "settings", "urgentQuota",
            "userProfiles", "users", "loginStats", "damageOrders", "accountingInvoices", "accountingSettlements",
            "departmentWork", "departmentLayouts");

    public void requireCollection(String collection) {
        if (!COLLECTIONS.contains(collection)) {
            throw new BusinessException("Unknown collection");
        }
    }
}
