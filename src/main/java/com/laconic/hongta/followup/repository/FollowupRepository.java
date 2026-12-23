package com.laconic.hongta.followup.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.followup.model.Followup;
import java.util.Optional;

public interface FollowupRepository {
    PageResult<Followup> search(String query, int page, int size);
    Optional<Followup> findById(long id);
    long insert(Followup row, String actor);
    void update(long id, Followup row);
}
