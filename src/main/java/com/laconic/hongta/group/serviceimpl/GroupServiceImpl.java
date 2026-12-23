package com.laconic.hongta.group.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.group.dto.request.GroupRequest;
import com.laconic.hongta.group.dto.response.GroupResponse;
import com.laconic.hongta.group.repository.GroupRepository;
import com.laconic.hongta.group.service.GroupService;
import com.laconic.hongta.group.validation.GroupValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GroupServiceImpl implements GroupService {

    private final GroupRepository groups;
    private final GroupValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public GroupServiceImpl(GroupRepository groups, GroupValidator validator, AccessGuard access, ActivityService activity) {
        this.groups = groups;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<GroupResponse> search(String query, int page, int size) {
        access.requireCap("manageCustomers");
        var result = groups.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(GroupResponse::from).toList(), result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public GroupResponse get(long groupId) {
        access.requireCap("manageCustomers");
        return GroupResponse.from(groups.findById(groupId).orElseThrow(() -> new NotFoundException("Group not found")));
    }

    @Override
    @Transactional
    public GroupResponse create(GroupRequest request) {
        access.requireCap("manageCustomers");
        validator.validate(request);
        long id = groups.insert(request.groupCode().trim(), request.groupName().trim(), Db.blankToNull(request.description()));
        activity.record("create", "group", request.groupCode(), "Create customer group");
        return get(id);
    }

    @Override
    @Transactional
    public GroupResponse update(long groupId, GroupRequest request) {
        access.requireCap("manageCustomers");
        validator.validate(request);
        if (groups.findById(groupId).isEmpty()) {
            throw new NotFoundException("Group not found");
        }
        groups.update(groupId, request.groupCode().trim(), request.groupName().trim(), Db.blankToNull(request.description()));
        activity.record("update", "group", Long.toString(groupId), "Update customer group");
        return get(groupId);
    }
}
