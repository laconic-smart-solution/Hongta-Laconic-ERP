package com.laconic.hongta.prodboard.dto.request;
import jakarta.validation.constraints.NotNull;
public record ReleaseRequest(@NotNull Long projectId, @NotNull Long productId) {}
