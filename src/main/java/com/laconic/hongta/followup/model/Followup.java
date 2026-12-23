package com.laconic.hongta.followup.model;

        import java.time.LocalDate;
import java.time.LocalDateTime;

        public record Followup(
                long followupId, Long projectId, String docNo, String title, String statusCode, String assigneeName, LocalDate dueDate, String note, java.time.LocalDateTime createdAt, String createdBy
        ) {
        }
