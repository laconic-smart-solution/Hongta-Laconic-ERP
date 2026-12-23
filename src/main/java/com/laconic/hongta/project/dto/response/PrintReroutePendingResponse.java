package com.laconic.hongta.project.dto.response;

import java.util.List;
import java.util.Map;

public record PrintReroutePendingResponse(
        String projectId,
        String eoNo,
        String customerName,
        List<Map<String, Object>> pendingItems
) {
}
