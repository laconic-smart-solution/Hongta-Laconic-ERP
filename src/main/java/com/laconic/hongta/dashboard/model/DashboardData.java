package com.laconic.hongta.dashboard.model;

import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Map;

/** One read of the documents the card rules need, as JSON arrays and as projects by id. */
public record DashboardData(
        String version,
        String projectsJson,
        String customersJson,
        String groupsJson,
        String usersJson,
        String creditNoteWaitJson,
        Map<String, ObjectNode> projects
) {
}
