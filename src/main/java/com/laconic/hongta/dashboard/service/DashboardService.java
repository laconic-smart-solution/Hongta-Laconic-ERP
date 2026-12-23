package com.laconic.hongta.dashboard.service;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.dashboard.model.DashboardFilter;
import java.util.List;

public interface DashboardService {

    /** Counts and amounts for every card the signed-in person can see; no project documents. */
    ObjectNode summary(DashboardFilter filter);

    /** One page of the projects behind a card, longest in the current step first. */
    PageResponse<ObjectNode> card(String key, DashboardFilter filter, String query, int page, int size);

    /**
     * Finds projects by number, customer or owner. With {@code row} only that department row's cards are
     * searched; with {@code card} only that card; otherwise every project.
     */
    List<ObjectNode> search(DashboardFilter filter, String query, String row, String card, int limit);
}
