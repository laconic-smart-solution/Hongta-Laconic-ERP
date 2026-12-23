package com.laconic.hongta.kb.dto.request;
import jakarta.validation.constraints.NotBlank;
public record KnowledgeAskRequest(@NotBlank String question) {}
