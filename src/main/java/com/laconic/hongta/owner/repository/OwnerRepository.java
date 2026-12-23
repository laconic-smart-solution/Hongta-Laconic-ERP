package com.laconic.hongta.owner.repository;
import com.laconic.hongta.owner.model.OrderOwner; import java.util.List;
public interface OwnerRepository { boolean orderExists(long orderId); List<OrderOwner> list(long orderId); void upsert(long orderId, String stageCode, Long employeeId, String employeeName); }
