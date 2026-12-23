package com.laconic.hongta.pettylink.repositorywrapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.pettylink.model.PettySecret;
import com.laconic.hongta.pettylink.repository.PettySecretRepository;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PettySecretRepositoryWrapper implements PettySecretRepository {

    private static final String SAVE = """
            MERGE INTO HT_PETTY_SECRET t
            USING (SELECT :token TOKEN FROM DUAL) s ON (t.TOKEN = s.TOKEN)
            WHEN MATCHED THEN UPDATE SET PIN_HASH = :pinHash, SALT = :salt, FAIL_COUNT = :failCount,
              LOCKED_UNTIL = :lockedUntil, SET_AT = :setAt, RESET_ACK = :resetAck
            WHEN NOT MATCHED THEN INSERT (TOKEN, PIN_HASH, SALT, FAIL_COUNT, LOCKED_UNTIL, SET_AT, RESET_ACK)
            VALUES (:token, :pinHash, :salt, :failCount, :lockedUntil, :setAt, :resetAck)
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public PettySecretRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<PettySecret> find(String token) {
        return jdbc.query("""
                SELECT TOKEN, PIN_HASH, SALT, FAIL_COUNT, LOCKED_UNTIL, SET_AT, RESET_ACK
                  FROM HT_PETTY_SECRET WHERE TOKEN = :token
                """, new MapSqlParameterSource("token", token), (rs, n) -> new PettySecret(
                Db.str(rs, "TOKEN"), Db.str(rs, "PIN_HASH"), Db.str(rs, "SALT"),
                rs.getInt("FAIL_COUNT"), Db.str(rs, "LOCKED_UNTIL"), Db.str(rs, "SET_AT"), Db.str(rs, "RESET_ACK")))
                .stream().findFirst();
    }

    @Override
    public void save(PettySecret secret) {
        jdbc.update(SAVE, new MapSqlParameterSource()
                .addValue("token", secret.token())
                .addValue("pinHash", secret.pinHash())
                .addValue("salt", secret.salt())
                .addValue("failCount", secret.failCount())
                .addValue("lockedUntil", secret.lockedUntil())
                .addValue("setAt", secret.setAt())
                .addValue("resetAck", secret.resetAck()));
    }
}
