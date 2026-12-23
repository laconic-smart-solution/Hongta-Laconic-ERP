package com.laconic.hongta.docfile.repository;
import com.laconic.hongta.docfile.model.DocFile; import java.util.List;
public interface DocFileRepository { java.util.List<DocFile> list(String sourceType, long sourceId); long insert(DocFile row, String actor); void delete(long id); }
