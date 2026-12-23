package com.laconic.hongta.kb.dto.request;

import jakarta.validation.constraints.NotBlank;

public record KnowledgeRequest(
        String categoryName, @NotBlank String question, String answer
) {
}
