package com.laconic.hongta.user.dto.response;

import com.laconic.hongta.common.HongtaCatalog;
import java.util.List;

public record UserCatalogResponse(
        List<String> pages,
        List<String> caps,
        List<HongtaCatalog.Preset> presets
) {
}
