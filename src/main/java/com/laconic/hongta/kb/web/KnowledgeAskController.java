package com.laconic.hongta.kb.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.kb.dto.request.KnowledgeAskRequest; import com.laconic.hongta.kb.model.KnowledgeAsk; import com.laconic.hongta.kb.service.KnowledgeAskService;
import jakarta.validation.Valid; import java.util.List; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/knowledge/asks")
public class KnowledgeAskController {
    private final KnowledgeAskService knowledgeAskService; public KnowledgeAskController(KnowledgeAskService knowledgeAskService) { this.knowledgeAskService = knowledgeAskService; }
    @GetMapping public ApiResponse<List<KnowledgeAsk>> list() { return ApiResponse.ok(knowledgeAskService.list()); }
    @PostMapping public ApiResponse<Long> ask(@Valid @RequestBody KnowledgeAskRequest request) { return ApiResponse.ok(knowledgeAskService.ask(request.question())); }
    @PostMapping("/{id}/answer") public ApiResponse<Void> answer(@PathVariable long id, @Valid @RequestBody KnowledgeAskRequest request) { knowledgeAskService.answer(id, request.question()); return ApiResponse.ok(null); }
}
