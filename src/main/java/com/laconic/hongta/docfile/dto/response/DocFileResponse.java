package com.laconic.hongta.docfile.dto.response;
import com.laconic.hongta.docfile.model.DocFile; import java.time.LocalDateTime;
public record DocFileResponse(long docFileId, String sourceType, long sourceId, String fileName, String fileUrl, String fileType, LocalDateTime creationDate, String createdBy) {
    public static DocFileResponse from(DocFile row) { return new DocFileResponse(row.docFileId(), row.sourceType(), row.sourceId(), row.fileName(), row.fileUrl(), row.fileType(), row.creationDate(), row.createdBy()); }
}
