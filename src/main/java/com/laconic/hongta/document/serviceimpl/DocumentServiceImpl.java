package com.laconic.hongta.document.serviceimpl;
import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.document.dto.request.DocumentLinkRequest;
import com.laconic.hongta.document.dto.response.DocumentLinkResponse;
import com.laconic.hongta.document.model.ErpDoc;
import com.laconic.hongta.document.repository.DocumentRepository;
import com.laconic.hongta.document.service.DocumentService;
import com.laconic.hongta.document.validation.DocumentValidator;
import com.laconic.hongta.project.repository.ProjectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service
public class DocumentServiceImpl implements DocumentService {
    private final DocumentRepository documents; private final DocumentValidator validator; private final ProjectRepository projects; private final AccessGuard access; private final ActivityService activity;
    public DocumentServiceImpl(DocumentRepository documents, DocumentValidator validator, ProjectRepository projects, AccessGuard access, ActivityService activity) {
        this.documents = documents; this.validator = validator; this.projects = projects; this.access = access; this.activity = activity;
    }
    @Override @Transactional public DocumentLinkResponse link(DocumentLinkRequest request) {
        access.requireCap("edit"); validator.validate(request);
        if (projects.findById(request.projectId()).isEmpty()) throw new NotFoundException("Project not found");
        String type = request.docType().trim().toUpperCase();
        ErpDoc doc = documents.find(type, request.docNo().trim()).orElse(null);
        documents.link(request.projectId(), type, doc, request.docNo().trim(), access.current().email());
        activity.record("link", "document", request.docNo(), type);
        if (doc == null) return new DocumentLinkResponse(false, null, type, request.docNo().trim(), null, null, null);
        boolean money = access.canSeeAmount();
        return new DocumentLinkResponse(true, doc.id(), type, doc.docNo(), money ? doc.amount() : null, doc.docDate(), doc.customerName());
    }
}
