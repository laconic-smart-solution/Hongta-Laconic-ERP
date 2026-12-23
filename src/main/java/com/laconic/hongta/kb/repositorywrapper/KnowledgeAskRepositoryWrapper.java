package com.laconic.hongta.kb.repositorywrapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.kb.model.KnowledgeAsk; import com.laconic.hongta.kb.repository.KnowledgeAskRepository;
import java.util.List; import org.springframework.jdbc.core.namedparam.*; import org.springframework.stereotype.Repository;
@Repository public class KnowledgeAskRepositoryWrapper implements KnowledgeAskRepository {
    private final NamedParameterJdbcTemplate jdbc; public KnowledgeAskRepositoryWrapper(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    public long ask(String question, String askedBy) { Long id = jdbc.queryForObject("SELECT HT_KB_ASK_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class); jdbc.update("INSERT INTO HT_PRODUCT_KB_ASK (ASK_ID, QUESTION, ASKED_BY, STATUS_CODE, CREATED_AT) VALUES (:id, :question, :askedBy, 'pending', SYSDATE)", new MapSqlParameterSource().addValue("id", id).addValue("question", question).addValue("askedBy", askedBy)); return id; }
    public List<KnowledgeAsk> list() { return jdbc.query("SELECT ASK_ID, QUESTION, ASKED_BY, STATUS_CODE, ANSWER, CREATED_AT FROM HT_PRODUCT_KB_ASK ORDER BY ASK_ID DESC", new MapSqlParameterSource(), (rs, n) -> new KnowledgeAsk(rs.getLong("ASK_ID"), Db.str(rs,"QUESTION"), Db.str(rs,"ASKED_BY"), Db.str(rs,"STATUS_CODE"), Db.str(rs,"ANSWER"), Db.getTime(rs,"CREATED_AT"))); }
    public void answer(long id, String answer) { jdbc.update("UPDATE HT_PRODUCT_KB_ASK SET ANSWER = :answer, STATUS_CODE = 'answered' WHERE ASK_ID = :id", new MapSqlParameterSource().addValue("id", id).addValue("answer", answer)); }
}
