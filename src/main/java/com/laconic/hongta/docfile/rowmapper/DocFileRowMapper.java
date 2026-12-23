package com.laconic.hongta.docfile.rowmapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.docfile.model.DocFile;
import java.sql.ResultSet; import java.sql.SQLException; import org.springframework.jdbc.core.RowMapper;
public final class DocFileRowMapper implements RowMapper<DocFile> {
    public static final DocFileRowMapper INSTANCE = new DocFileRowMapper(); private DocFileRowMapper() {}
    public DocFile mapRow(ResultSet rs, int n) throws SQLException { return new DocFile(rs.getLong("DOC_FILE_ID"), Db.str(rs,"SOURCE_TYPE"), rs.getLong("SOURCE_ID"), Db.str(rs,"FILE_NAME"), Db.str(rs,"FILE_URL"), Db.str(rs,"FILE_TYPE"), Db.getTime(rs,"CREATION_DATE"), Db.str(rs,"CREATED_BY")); }
}
