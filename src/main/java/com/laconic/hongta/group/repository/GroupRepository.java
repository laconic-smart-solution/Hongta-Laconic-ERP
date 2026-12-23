package com.laconic.hongta.group.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.group.model.CustomerGroup;
import java.util.Optional;

public interface GroupRepository {

    PageResult<CustomerGroup> search(String query, int page, int size);

    Optional<CustomerGroup> findById(long groupId);

    long insert(String code, String name, String description);

    void update(long groupId, String code, String name, String description);
}
