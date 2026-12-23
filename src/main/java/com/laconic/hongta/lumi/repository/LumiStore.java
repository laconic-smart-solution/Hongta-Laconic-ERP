package com.laconic.hongta.lumi.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class LumiStore {

    public record ChatRow(String id, long ts, String body) {
    }

    private final NamedParameterJdbcTemplate jdbc;

    public LumiStore(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<String> setting(String key) {
        List<String> rows = jdbc.query(
                "SELECT BODY FROM HT_LUMI_SETTING WHERE SETTING_KEY = :key",
                new MapSqlParameterSource("key", key),
                (rs, n) -> rs.getString("BODY"));
        return rows.stream().findFirst();
    }

    public void saveSetting(String key, String body) {
        jdbc.update("""
                MERGE INTO HT_LUMI_SETTING t
                USING (SELECT :key SETTING_KEY FROM DUAL) s
                   ON (t.SETTING_KEY = s.SETTING_KEY)
                WHEN MATCHED THEN UPDATE SET BODY = :body
                WHEN NOT MATCHED THEN INSERT (SETTING_KEY, BODY) VALUES (:key, :body)
                """, new MapSqlParameterSource().addValue("key", key).addValue("body", body, Types.CLOB));
    }

    public boolean insertChat(String id, long ts, String groupId, String userId, String body) {
        int rows = jdbc.update("""
                INSERT INTO HT_LUMI_CHAT (CHAT_ID, TS, GROUP_ID, USER_ID, SHEET_OK, BODY)
                SELECT :id, :ts, :groupId, :userId, 'N', :body FROM DUAL
                 WHERE NOT EXISTS (SELECT 1 FROM HT_LUMI_CHAT WHERE CHAT_ID = :id)
                """, new MapSqlParameterSource()
                .addValue("id", id)
                .addValue("ts", ts)
                .addValue("groupId", groupId)
                .addValue("userId", userId)
                .addValue("body", body, Types.CLOB));
        return rows > 0;
    }

    public List<ChatRow> chats(long from, Long to, int limit) {
        int safe = Math.min(Math.max(limit, 1), 2000);
        String sql = """
                SELECT CHAT_ID, TS, BODY FROM HT_LUMI_CHAT
                 WHERE TS >= :from AND (:to IS NULL OR TS < :to)
                 ORDER BY TS
                 FETCH FIRST %d ROWS ONLY
                """.formatted(safe);
        return jdbc.query(sql, new MapSqlParameterSource()
                .addValue("from", from)
                .addValue("to", to), LumiStore::chat);
    }

    public void access(String label, String scope, String ip, int rows, boolean ok, String detail) {
        jdbc.update("""
                INSERT INTO HT_LUMI_ACCESS (ACCESS_ID, KEY_LABEL, SCOPE_NAME, SOURCE_IP, ROW_COUNT, OK_FLAG, DETAIL, CREATED_AT)
                VALUES (HT_LUMI_ACCESS_SEQ.NEXTVAL, :label, :scope, :ip, :rows, :ok, :detail, SYSDATE)
                """, new MapSqlParameterSource()
                .addValue("label", label)
                .addValue("scope", scope)
                .addValue("ip", ip)
                .addValue("rows", rows)
                .addValue("ok", ok ? "Y" : "N")
                .addValue("detail", detail == null ? null : detail.substring(0, Math.min(500, detail.length()))));
    }

    public void saveJson(String table, String idColumn, String id, String body, String extraColumn, String extra) {
        String sql = "MERGE INTO " + table + " t USING (SELECT :id ID FROM DUAL) s ON (t." + idColumn + " = s.ID) "
                + "WHEN MATCHED THEN UPDATE SET BODY = :body" + (extraColumn == null ? "" : ", " + extraColumn + " = :extra")
                + " WHEN NOT MATCHED THEN INSERT (" + idColumn + ", BODY" + (extraColumn == null ? "" : ", " + extraColumn) + ") "
                + "VALUES (:id, :body" + (extraColumn == null ? "" : ", :extra") + ")";
        jdbc.update(sql, new MapSqlParameterSource()
                .addValue("id", id)
                .addValue("body", body, Types.CLOB)
                .addValue("extra", extra));
    }

    public Optional<String> json(String table, String idColumn, String id) {
        List<String> rows = jdbc.query(
                "SELECT BODY FROM " + table + " WHERE " + idColumn + " = :id",
                new MapSqlParameterSource("id", id),
                (rs, n) -> rs.getString("BODY"));
        return rows.stream().findFirst();
    }

    public List<String> bodies(String table) {
        return jdbc.query("SELECT BODY FROM " + table, new MapSqlParameterSource(), (rs, n) -> rs.getString("BODY"));
    }

    private static ChatRow chat(ResultSet rs, int n) throws SQLException {
        return new ChatRow(rs.getString("CHAT_ID"), rs.getLong("TS"), rs.getString("BODY"));
    }
}
