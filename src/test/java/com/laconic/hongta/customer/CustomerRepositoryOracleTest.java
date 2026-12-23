package com.laconic.hongta.customer;

import static org.assertj.core.api.Assertions.assertThat;

import com.laconic.hongta.customer.repository.CustomerRepository;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
@Tag("oracle")
class CustomerRepositoryOracleTest {

    @Autowired
    CustomerRepository customers;

    @Test
    void readsCustomers() {
        var page = customers.search(null, 1, 5);
        assertThat(page.total()).isGreaterThanOrEqualTo(0);
        assertThat(page.items()).isNotNull();
    }
}
