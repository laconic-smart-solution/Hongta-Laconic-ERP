package com.laconic.hongta.customer.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.customer.dto.request.CustomerRequest;
import com.laconic.hongta.customer.dto.response.CustomerResponse;

public interface CustomerService {

    PageResponse<CustomerResponse> search(String query, int page, int size);

    CustomerResponse get(long customerId);

    CustomerResponse create(CustomerRequest request);

    CustomerResponse update(long customerId, CustomerRequest request);
}
