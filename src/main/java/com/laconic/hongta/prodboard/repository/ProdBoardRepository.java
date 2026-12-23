package com.laconic.hongta.prodboard.repository;
import com.laconic.hongta.prodboard.model.ProdTask; import java.util.List; import java.util.Optional;
public interface ProdBoardRepository { List<ProdTask> list(String status); Optional<ProdTask> find(long id); void insertFromProduct(long projectId, long productId); void start(long id, String actor); void finish(long id, String actor); long addShot(Long projectId, Integer stepIndex, String fileUrl, String actor); }
