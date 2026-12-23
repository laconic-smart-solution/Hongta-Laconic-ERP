package com.laconic.hongta.customer.dto.response;

import com.laconic.hongta.customer.model.Customer;

public record CustomerResponse(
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
    public static CustomerResponse from(Customer customer) {
        return new CustomerResponse(customer.customerId(), customer.customerCode(), customer.customerName(),
                customer.taxNo(), customer.tel(), customer.address(), customer.status(), customer.customerGroupId(),
                customer.groupName(), customer.siteName(), customer.sitePhone(), customer.contactPerson(),
                customer.salesRepId(), customer.paymentTermId(), customer.paymentTermCode(), customer.paymentTermName(),
                customer.paymentDays(), customer.capexNeeded(), customer.grNeeded());
    }
}
