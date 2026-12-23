package com.laconic.hongta.customer.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.customer.dto.request.CustomerRequest;
import org.springframework.stereotype.Component;

@Component
public class CustomerValidator {

    public void validate(CustomerRequest request) {
        if (request.customerCode().length() > 80) {
            throw new BusinessException("customerCode is too long");
        }
        if (request.customerName() != null && request.customerName().length() > 300) {
            throw new BusinessException("customerName is too long");
        }
        flag(request.capexNeeded(), "capexNeeded");
        flag(request.grNeeded(), "grNeeded");
    }

    private void flag(String value, String field) {
        String flag = Db.blankToNull(value);
        if (flag != null && !flag.equalsIgnoreCase("Y") && !flag.equalsIgnoreCase("N")) {
            throw new BusinessException(field + " must be Y or N");
        }
    }
}
