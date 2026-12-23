package com.laconic.hongta.document.validation;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.HongtaConstants;
import com.laconic.hongta.document.dto.request.DocumentLinkRequest;
import org.springframework.stereotype.Component;
@Component
public class DocumentValidator {
    public void validate(DocumentLinkRequest request) {
        if (!HongtaConstants.DOC_LINK_TYPES.contains(request.docType())) throw new BusinessException("docType must be QT, SO, IV, BI, RE, or SR");
    }
}
