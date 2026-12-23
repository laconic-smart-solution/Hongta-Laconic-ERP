package com.laconic.hongta.support.dto.request;

import jakarta.validation.constraints.NotBlank;

public record SupportTicketRequest(
        @NotBlank String title, String body, String statusCode, String reporterEmail, String assigneeEmail, String replyText
) {
}
