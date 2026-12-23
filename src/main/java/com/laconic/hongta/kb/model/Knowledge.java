package com.laconic.hongta.kb.model;

import java.time.LocalDateTime;

public record Knowledge(
        long kbId, String categoryName, String question, String answer, java.time.LocalDateTime createdAt, String createdBy
) {
}
