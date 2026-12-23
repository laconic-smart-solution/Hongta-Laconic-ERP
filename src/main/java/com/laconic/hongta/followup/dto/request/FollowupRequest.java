package com.laconic.hongta.followup.dto.request;

        import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

        public record FollowupRequest(
                Long projectId, String docNo, @NotBlank String title, String statusCode, String assigneeName, LocalDate dueDate, String note
        ) {
        }
