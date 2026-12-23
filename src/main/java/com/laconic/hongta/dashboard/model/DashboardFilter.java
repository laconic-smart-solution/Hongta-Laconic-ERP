package com.laconic.hongta.dashboard.model;

/** The dashboard's year / month / owner pickers and the department an admin is viewing as. */
public record DashboardFilter(String year, String month, String owner, String viewDept) {

    public DashboardFilter {
        year = year == null ? "" : year.trim();
        month = month == null ? "" : month.trim();
        owner = owner == null ? "" : owner.trim();
        viewDept = viewDept == null ? "" : viewDept.trim();
    }
}
