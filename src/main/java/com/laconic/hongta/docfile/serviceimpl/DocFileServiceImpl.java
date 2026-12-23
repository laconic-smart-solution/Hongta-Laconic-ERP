package com.laconic.hongta.docfile.serviceimpl;
import com.laconic.hongta.activity.service.ActivityService; import com.laconic.hongta.common.AccessGuard; import com.laconic.hongta.docfile.dto.request.DocFileRequest; import com.laconic.hongta.docfile.dto.response.DocFileResponse; import com.laconic.hongta.docfile.model.DocFile; import com.laconic.hongta.docfile.repository.DocFileRepository; import com.laconic.hongta.docfile.service.DocFileService; import com.laconic.hongta.docfile.validation.DocFileValidator;
import java.util.List; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
@Service public class DocFileServiceImpl implements DocFileService {
    private final DocFileRepository files; private final DocFileValidator validator; private final AccessGuard access; private final ActivityService activity;
    public DocFileServiceImpl(DocFileRepository files, DocFileValidator validator, AccessGuard access, ActivityService activity) { this.files = files; this.validator = validator; this.access = access; this.activity = activity; }
    @Transactional(readOnly = true) public List<DocFileResponse> list(String sourceType, long sourceId) { access.current(); return files.list(sourceType, sourceId).stream().map(DocFileResponse::from).toList(); }
    @Transactional public DocFileResponse create(DocFileRequest request) { access.requireCap("edit"); validator.validate(request); long id = files.insert(new DocFile(0, request.sourceType(), request.sourceId(), request.fileName(), request.fileUrl(), request.fileType(), null, null), access.current().email()); activity.record("create", "docfile", Long.toString(id), request.fileName()); return files.list(request.sourceType(), request.sourceId()).stream().filter(row -> row.docFileId() == id).map(DocFileResponse::from).findFirst().orElseThrow(); }
    @Transactional public void delete(long id) { access.requireCap("editLockedDoc"); files.delete(id); }
}
