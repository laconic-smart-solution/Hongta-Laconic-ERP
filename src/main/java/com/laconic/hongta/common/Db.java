package com.laconic.hongta.common;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;

public final class Db {

    private Db() {
    }

    public static Date date(LocalDate value) {
        return value == null ? null : Date.valueOf(value);
    }

    public static LocalDate getDate(ResultSet rs, String column) throws SQLException {
        Date value = rs.getDate(column);
        return value == null ? null : value.toLocalDate();
    }

    public static LocalDateTime getTime(ResultSet rs, String column) throws SQLException {
        Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toLocalDateTime();
    }

    public static String str(ResultSet rs, String column) throws SQLException {
        return rs.getString(column);
    }

    public static Long lng(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
        return rs.wasNull() ? null : value;
    }

    public static Integer integer(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    public static BigDecimal num(ResultSet rs, String column) throws SQLException {
        return rs.getBigDecimal(column);
    }

    public static String yn(String value) {
        return "Y".equalsIgnoreCase(value) ? "Y" : "N";
    }

    /** Y=active, N=inactive/resigned, R=registered (needs profile), P=pending Jessie approval. */
    public static String activeFlag(String value) {
        if (value == null || value.isBlank()) {
            return "Y";
        }
        String flag = value.trim().toUpperCase();
        if ("Y".equals(flag) || "N".equals(flag) || "R".equals(flag) || "P".equals(flag)) {
            return flag;
        }
        return "N";
    }

    public static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
