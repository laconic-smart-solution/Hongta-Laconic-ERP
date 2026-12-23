package com.laconic.hongta.kb.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.kb.dto.request.KnowledgeRequest;
import org.springframework.stereotype.Component;

@Component
public class KnowledgeValidator {
    public void validate(KnowledgeRequest request) {
        if (request.question().length() > 1000) throw new BusinessException("Question is too long");
    }
}
