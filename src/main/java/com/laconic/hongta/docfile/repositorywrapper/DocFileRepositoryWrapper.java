package com.laconic.hongta.docfile.repositorywrapper;
import com.laconic.hongta.docfile.model.DocFile; import com.laconic.hongta.docfile.repository.DocFileRepository; import com.laconic.hongta.docfile.rowmapper.DocFileRowMapper;
import java.util.List; import org.springframework.jdbc.core.namedparam.*; import org.springframework.stereotype.Repository;
@Repository public class DocFileRepositoryWrapper implements DocFileRepository {
    private static final String LIST = "SELECT DOC_FILE_ID, SOURCE_TYPE, SOURCE_ID, FILE_NAME, FILE_URL, FILE_TYPE, CREATION_DATE, CREATED_BY FROM HT_DOC_FILE WHERE SOURCE_TYPE = :sourceType AND SOURCE_ID = :sourceId ORDER BY DOC_FILE_ID";
    private static final String INSERT = "INSERT INTO HT_DOC_FILE (DOC_FILE_ID, SOURCE_TYPE, SOURCE_ID, FILE_NAME, FILE_URL, FILE_TYPE, CREATION_DATE, CREATED_BY) VALUES (HT_DOC_FILE_SEQ.NEXTVAL, :sourceType, :sourceId, :fileName, :fileUrl, :fileType, SYSDATE, :actor)";
    private static final String DELETE = "DELETE FROM HT_DOC_FILE WHERE DOC_FILE_ID = :id";
    private final NamedParameterJdbcTemplate jdbc;
    public DocFileRepositoryWrapper(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    public List<DocFile> list(String sourceType, long sourceId) { return jdbc.query(LIST, new MapSqlParameterSource().addValue("sourceType", sourceType).addValue("sourceId", sourceId), DocFileRowMapper.INSTANCE); }
    public long insert(DocFile row, String actor) {
        Long id = jdbc.queryForObject("SELECT HT_DOC_FILE_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        jdbc.update("INSERT INTO HT_DOC_FILE (DOC_FILE_ID, SOURCE_TYPE, SOURCE_ID, FILE_NAME, FILE_URL, FILE_TYPE, CREATION_DATE, CREATED_BY) VALUES (:id, :sourceType, :sourceId, :fileName, :fileUrl, :fileType, SYSDATE, :actor)",
            new MapSqlParameterSource().addValue("id", id).addValue("sourceType", row.sourceType()).addValue("sourceId", row.sourceId()).addValue("fileName", row.fileName()).addValue("fileUrl", row.fileUrl()).addValue("fileType", row.fileType()).addValue("actor", actor));
        return id;
    }
    public void delete(long id) { jdbc.update(DELETE, new MapSqlParameterSource("id", id)); }
}
