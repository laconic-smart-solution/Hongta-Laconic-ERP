package com.laconic.hongta.store.repository;

import com.laconic.hongta.store.model.ProjectScalars;
import com.laconic.hongta.store.model.StoredDoc;
import java.util.List;
import java.util.Optional;

public interface StoreRepository {

    List<StoredDoc> list(String collection, int page, int size);

    /** Full collection without the window-function paging used by the store API. */
    List<StoredDoc> listAll(String collection);

    long count(String collection);

    /** Changes whenever a document in any of these collections is added, saved or deleted. */
    String version(List<String> collections);

    Optional<StoredDoc> find(String collection, String docKey);

    void save(String collection, String docKey, String body, String actor);

    void delete(String collection, String docKey);

    String nextKey(String collection);

    long projectIdFor(String docKey);

    void syncProject(ProjectScalars row);

    void markProjectDeleted(String docKey, String actor);
}
