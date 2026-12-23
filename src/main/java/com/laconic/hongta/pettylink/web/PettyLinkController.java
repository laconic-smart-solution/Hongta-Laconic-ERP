package com.laconic.hongta.pettylink.web;

import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.pettylink.service.PettyLinkService;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/petty-link")
public class PettyLinkController {

    private final PettyLinkService pettyLinkService;

    public PettyLinkController(PettyLinkService pettyLinkService) {
        this.pettyLinkService = pettyLinkService;
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> handle(@RequestBody Map<String, Object> request) {
        return ApiResponse.ok(pettyLinkService.handle(request));
    }
}
