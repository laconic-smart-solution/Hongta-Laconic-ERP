package com.laconic.hongta.support.model;



public record SupportTicket(
        long ticketId, String title, String body, String statusCode, String reporterEmail, String assigneeEmail, String replyText
) {
}
