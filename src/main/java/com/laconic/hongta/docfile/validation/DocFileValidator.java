package com.laconic.hongta.docfile.validation;
import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.common.HongtaConstants; import com.laconic.hongta.docfile.dto.request.DocFileRequest;
import org.springframework.stereotype.Component;
@Component public class DocFileValidator { public void validate(DocFileRequest request) { if (!HongtaConstants.DOC_SOURCE_TYPES.contains(request.sourceType())) throw new BusinessException("sourceType must be QT, SO, IV, or CM"); if (!request.fileUrl().startsWith("http")) throw new BusinessException("fileUrl must be an http link"); } }
