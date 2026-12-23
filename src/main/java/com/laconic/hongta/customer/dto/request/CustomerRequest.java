package com.laconic.hongta.customer.dto.request;

import jakarta.validation.constraints.NotBlank;

public record CustomerRequest(
        @NotBlank String customerCode,
        String customerName,
        String taxNo,
        String tel,
        String address,
        Long customerGroupId,
        String siteName,
        String sitePhone,
        String contactPerson,
        String capexNeeded,
        String grNeeded
) {
}
