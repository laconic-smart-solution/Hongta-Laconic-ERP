package com.laconic.hongta.common;

import java.sql.Types;
import javax.sql.DataSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.ParsedSql;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.PreparedStatementCreatorFactory;

/**
 * Oracle rejects {@code setNull} when Spring has no SQL type for a null bind.
 * Nulls without a declared type are sent as VARCHAR, which {@code IS NULL} accepts.
 */
public class OracleNamedParameterJdbcTemplate extends NamedParameterJdbcTemplate {

    public OracleNamedParameterJdbcTemplate(DataSource dataSource) {
        super(dataSource);
    }

    @Override
    protected PreparedStatementCreatorFactory getPreparedStatementCreatorFactory(
            ParsedSql parsedSql, SqlParameterSource paramSource) {
        return super.getPreparedStatementCreatorFactory(parsedSql, typed(paramSource));
    }

    private static SqlParameterSource typed(SqlParameterSource source) {
        if (source instanceof TypedNullSource) {
            return source;
        }
        return new TypedNullSource(source);
    }

    private static final class TypedNullSource implements SqlParameterSource {

        private final SqlParameterSource delegate;

        private TypedNullSource(SqlParameterSource delegate) {
            this.delegate = delegate;
        }

        @Override
        public boolean hasValue(String paramName) {
            return delegate.hasValue(paramName);
        }

        @Override
        public Object getValue(String paramName) throws IllegalArgumentException {
            return delegate.getValue(paramName);
        }

        @Override
        public int getSqlType(String paramName) {
            int declared = delegate.getSqlType(paramName);
            if (getValue(paramName) == null && (declared == TYPE_UNKNOWN || declared == Types.OTHER)) {
                return Types.VARCHAR;
            }
            return declared;
        }

        @Override
        public String getTypeName(String paramName) {
            return delegate.getTypeName(paramName);
        }

        @Override
        public String[] getParameterNames() {
            return delegate.getParameterNames();
        }
    }
}
