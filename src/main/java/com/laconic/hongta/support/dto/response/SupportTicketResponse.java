package com.laconic.hongta.support.dto.response;

import com.laconic.hongta.support.model.SupportTicket;


public record SupportTicketResponse(
        long ticketId, String title, String body, String statusCode, String reporterEmail, String assigneeEmail, String replyText
) {
    public static SupportTicketResponse from(SupportTicket row, boolean showMoney) {
        return new SupportTicketResponse(row.ticketId(), row.title(), row.body(), row.statusCode(), row.reporterEmail(), row.assigneeEmail(), row.replyText());
    }
}
