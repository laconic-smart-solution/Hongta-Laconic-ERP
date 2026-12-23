package com.laconic.hongta.document.web;
import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.document.dto.request.DocumentLinkRequest;
import com.laconic.hongta.document.dto.response.DocumentLinkResponse;
import com.laconic.hongta.document.service.DocumentService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/documents")
public class DocumentController {
    private final DocumentService documentService;
    public DocumentController(DocumentService documentService) { this.documentService = documentService; }
    @PostMapping("/link") public ApiResponse<DocumentLinkResponse> link(@Valid @RequestBody DocumentLinkRequest request) { return ApiResponse.ok(documentService.link(request)); }
}
