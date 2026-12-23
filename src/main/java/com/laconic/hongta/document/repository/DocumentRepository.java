package com.laconic.hongta.document.repository;
import com.laconic.hongta.document.model.ErpDoc;
import java.util.Optional;
public interface DocumentRepository {
    Optional<ErpDoc> find(String docType, String docNo);
    void link(long projectId, String docType, ErpDoc doc, String typedNo, String actor);
}
