package com.laconic.hongta.customer.model;

public record Customer(
        long customerId,
        String customerCode,
        String customerName,
        String taxNo,
        String tel,
        String address,
        String status,
        Long customerGroupId,
        String groupName,
        String siteName,
        String sitePhone,
        String contactPerson,
        String salesRepId,
        Long paymentTermId,
        String paymentTermCode,
        String paymentTermName,
        Integer paymentDays,
        String capexNeeded,
        String grNeeded
) {
}
