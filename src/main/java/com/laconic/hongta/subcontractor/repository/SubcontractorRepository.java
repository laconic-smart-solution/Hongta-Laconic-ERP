package com.laconic.hongta.subcontractor.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.subcontractor.model.Subcontractor;
import java.util.Optional;

public interface SubcontractorRepository {
    PageResult<Subcontractor> search(String query, int page, int size);
    Optional<Subcontractor> findById(long id);
    long insert(Subcontractor row, String actor);
    void update(long id, Subcontractor row);
}
