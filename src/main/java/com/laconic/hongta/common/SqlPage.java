package com.laconic.hongta.common;

public final class SqlPage {

    private SqlPage() {
    }

    public static int page(int page) {
        return page < 1 ? 1 : page;
    }

    public static int size(int size) {
        if (size < 1) {
            return 20;
        }
        return Math.min(size, 200);
    }

    public static int start(int page, int size) {
        return (page(page) - 1) * size(size) + 1;
    }

    public static int end(int page, int size) {
        return page(page) * size(size);
    }

    public static String wrap(String selectSql, String orderBySql) {
        return "SELECT * FROM (SELECT src.*, ROW_NUMBER() OVER (ORDER BY " + orderBySql
                + ") rn FROM (" + selectSql + ") src) WHERE rn BETWEEN :startRow AND :endRow";
    }

    public static String count(String selectSql) {
        return "SELECT COUNT(*) FROM (" + selectSql + ")";
    }
}
