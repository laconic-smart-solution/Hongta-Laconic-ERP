package com.laconic.hongta.kb.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.kb.model.Knowledge;
import java.util.Optional;

public interface KnowledgeRepository {
    PageResult<Knowledge> search(String query, int page, int size);
    Optional<Knowledge> findById(long id);
    long insert(Knowledge row, String actor);
    void update(long id, Knowledge row);
}
