package com.laconic.hongta.followup.model;
import java.time.LocalDateTime;
public record MailTrack(long mailId, Long projectId, String mailType, LocalDateTime sentAt, String resolvedFlag, String note) {}
