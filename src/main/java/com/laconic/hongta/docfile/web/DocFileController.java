package com.laconic.hongta.docfile.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.docfile.dto.request.DocFileRequest; import com.laconic.hongta.docfile.dto.response.DocFileResponse; import com.laconic.hongta.docfile.service.DocFileService;
import jakarta.validation.Valid; import java.util.List; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/doc-files")
public class DocFileController {
    private final DocFileService docFileService; public DocFileController(DocFileService docFileService) { this.docFileService = docFileService; }
    @GetMapping public ApiResponse<List<DocFileResponse>> list(@RequestParam String sourceType, @RequestParam long sourceId) { return ApiResponse.ok(docFileService.list(sourceType, sourceId)); }
    @PostMapping public ApiResponse<DocFileResponse> create(@Valid @RequestBody DocFileRequest request) { return ApiResponse.ok(docFileService.create(request)); }
    @DeleteMapping("/{id}") public ApiResponse<Void> delete(@PathVariable long id) { docFileService.delete(id); return ApiResponse.ok(null); }
}
