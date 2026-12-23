package com.laconic.hongta.kb.model;
import java.time.LocalDateTime;
public record KnowledgeAsk(long askId, String question, String askedBy, String statusCode, String answer, LocalDateTime createdAt) {}
