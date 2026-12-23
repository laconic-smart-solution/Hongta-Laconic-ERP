package com.laconic.hongta.docfile.model;
import java.time.LocalDateTime;
public record DocFile(long docFileId, String sourceType, long sourceId, String fileName, String fileUrl, String fileType, LocalDateTime creationDate, String createdBy) {}
