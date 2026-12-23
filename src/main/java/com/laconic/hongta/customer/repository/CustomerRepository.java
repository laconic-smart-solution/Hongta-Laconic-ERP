package com.laconic.hongta.customer.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.customer.model.Customer;
import java.util.Optional;

public interface CustomerRepository {

    PageResult<Customer> search(String query, int page, int size);

    Optional<Customer> findById(long customerId);

    long insert(Customer customer, String actor);

    void update(Customer customer, String actor);

    void updateSiteAndContact(long customerId, String siteName, String address, String sitePhone, String contactPerson, String actor);

    void updateFlags(long customerId, String capexNeeded, String grNeeded);

    boolean codeTaken(String customerCode);

    String groupName(Long groupId);
}
