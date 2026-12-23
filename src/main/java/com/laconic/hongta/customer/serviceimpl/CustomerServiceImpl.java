package com.laconic.hongta.customer.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.customer.dto.request.CustomerRequest;
import com.laconic.hongta.customer.dto.response.CustomerResponse;
import com.laconic.hongta.customer.model.Customer;
import com.laconic.hongta.customer.repository.CustomerRepository;
import com.laconic.hongta.customer.service.CustomerService;
import com.laconic.hongta.customer.validation.CustomerValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustomerServiceImpl implements CustomerService {

    private final CustomerRepository customers;
    private final CustomerValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public CustomerServiceImpl(CustomerRepository customers, CustomerValidator validator, AccessGuard access, ActivityService activity) {
        this.customers = customers;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CustomerResponse> search(String query, int page, int size) {
        access.requireCap("seeCustomer");
        var result = customers.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(CustomerResponse::from).toList(), result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public CustomerResponse get(long customerId) {
        access.requireCap("seeCustomer");
        return CustomerResponse.from(require(customerId));
    }

    @Override
    @Transactional
    public CustomerResponse create(CustomerRequest request) {
        access.requireCap("manageCustomers");
        validator.validate(request);
        if (customers.codeTaken(request.customerCode().trim())) {
            throw new BusinessException("Customer code already exists");
        }
        String groupName = groupName(request.customerGroupId());
        Customer draft = toModel(0, request, groupName);
        long id = customers.insert(draft, access.current().email());
        customers.updateSiteAndContact(id, Db.blankToNull(request.siteName()), Db.blankToNull(request.address()),
                Db.blankToNull(request.sitePhone()), Db.blankToNull(request.contactPerson()), access.current().email());
        saveFlags(id, request);
        activity.record("create", "customer", request.customerCode(), "Create customer");
        return CustomerResponse.from(require(id));
    }

    @Override
    @Transactional
    public CustomerResponse update(long customerId, CustomerRequest request) {
        access.requireCap("manageCustomers");
        validator.validate(request);
        require(customerId);
        String groupName = groupName(request.customerGroupId());
        customers.update(toModel(customerId, request, groupName), access.current().email());
        customers.updateSiteAndContact(customerId, Db.blankToNull(request.siteName()), Db.blankToNull(request.address()),
                Db.blankToNull(request.sitePhone()), Db.blankToNull(request.contactPerson()), access.current().email());
        saveFlags(customerId, request);
        activity.record("update", "customer", Long.toString(customerId), "Update customer");
        return CustomerResponse.from(require(customerId));
    }

    private void saveFlags(long customerId, CustomerRequest request) {
        if (Db.blankToNull(request.capexNeeded()) == null && Db.blankToNull(request.grNeeded()) == null) {
            return;
        }
        customers.updateFlags(customerId, Db.yn(request.capexNeeded()), Db.yn(request.grNeeded()));
    }

    private String groupName(Long groupId) {
        if (groupId == null) {
            return null;
        }
        String name = customers.groupName(groupId);
        if (name == null) {
            throw new BusinessException("Customer group not found");
        }
        return name;
    }

    private Customer require(long customerId) {
        return customers.findById(customerId).orElseThrow(() -> new NotFoundException("Customer not found"));
    }

    private Customer toModel(long customerId, CustomerRequest request, String groupName) {
        return new Customer(customerId, request.customerCode().trim(), Db.blankToNull(request.customerName()),
                Db.blankToNull(request.taxNo()), Db.blankToNull(request.tel()), Db.blankToNull(request.address()),
                null, request.customerGroupId(), groupName, Db.blankToNull(request.siteName()),
                Db.blankToNull(request.sitePhone()), Db.blankToNull(request.contactPerson()),
                null, null, null, null, null, Db.yn(request.capexNeeded()), Db.yn(request.grNeeded()));
    }
}
