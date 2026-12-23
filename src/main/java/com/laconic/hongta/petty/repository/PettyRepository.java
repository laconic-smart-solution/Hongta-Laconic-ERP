package com.laconic.hongta.petty.repository;
import com.laconic.hongta.common.PageResult; import com.laconic.hongta.petty.model.PettyCash; import java.util.Optional;
public interface PettyRepository {
    PageResult<PettyCash> search(String query, String requester, int page, int size);
    Optional<PettyCash> find(long id);
    long insert(PettyCash row);
    void updateStatus(long id, String status, String column, String actor);
    void setSlip(long id, String slipUrl);
    void setExpress(long id, String expressNo);
    void setClear(long id, String note, String actor);
}
