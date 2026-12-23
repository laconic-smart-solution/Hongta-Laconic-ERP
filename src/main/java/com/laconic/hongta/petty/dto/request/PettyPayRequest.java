package com.laconic.hongta.petty.dto.request;
import jakarta.validation.constraints.NotBlank;
public record PettyPayRequest(@NotBlank String slipUrl) {}
