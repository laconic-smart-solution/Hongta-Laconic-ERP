package com.laconic.hongta.followup.dto.response;

        import com.laconic.hongta.followup.model.Followup;
        import java.time.LocalDate;
import java.time.LocalDateTime;

        public record FollowupResponse(
                long followupId, Long projectId, String docNo, String title, String statusCode, String assigneeName, LocalDate dueDate, String note, java.time.LocalDateTime createdAt, String createdBy
        ) {
            public static FollowupResponse from(Followup row, boolean showMoney) {
                return new FollowupResponse(row.followupId(), row.projectId(), row.docNo(), row.title(), row.statusCode(), row.assigneeName(), row.dueDate(), row.note(), row.createdAt(), row.createdBy());
            }
        }
