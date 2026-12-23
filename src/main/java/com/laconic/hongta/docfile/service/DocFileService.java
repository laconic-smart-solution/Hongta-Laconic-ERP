package com.laconic.hongta.docfile.service;
import com.laconic.hongta.docfile.dto.request.DocFileRequest; import com.laconic.hongta.docfile.dto.response.DocFileResponse; import java.util.List;
public interface DocFileService { List<DocFileResponse> list(String sourceType, long sourceId); DocFileResponse create(DocFileRequest request); void delete(long id); }
