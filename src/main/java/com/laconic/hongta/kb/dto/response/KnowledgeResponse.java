package com.laconic.hongta.kb.dto.response;

import com.laconic.hongta.kb.model.Knowledge;
import java.time.LocalDateTime;

public record KnowledgeResponse(
        long kbId, String categoryName, String question, String answer, java.time.LocalDateTime createdAt, String createdBy
) {
    public static KnowledgeResponse from(Knowledge row, boolean showMoney) {
        return new KnowledgeResponse(row.kbId(), row.categoryName(), row.question(), row.answer(), row.createdAt(), row.createdBy());
    }
}
