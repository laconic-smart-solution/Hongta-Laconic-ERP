package com.laconic.hongta.project.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.ForbiddenException;
import com.laconic.hongta.common.HongtaConstants;
import com.laconic.hongta.common.HongtaPrincipal;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.project.dto.request.CancelRequest;
import com.laconic.hongta.project.dto.request.CloseRequest;
import com.laconic.hongta.project.dto.request.PinRequest;
import com.laconic.hongta.project.dto.request.PrintRerouteRequest;
import com.laconic.hongta.project.dto.request.ProjectRequest;
import com.laconic.hongta.project.dto.request.StageRequest;
import com.laconic.hongta.project.dto.response.CommissionResponse;
import com.laconic.hongta.project.dto.response.PrintReroutePendingResponse;
import com.laconic.hongta.project.dto.response.ProjectResponse;
import com.laconic.hongta.project.dto.response.StageResponse;
import com.laconic.hongta.project.dto.response.WorkPathResponse;
import com.laconic.hongta.project.model.OutstandingRow;
import com.laconic.hongta.project.model.Project;
import com.laconic.hongta.project.model.RrCounts;
import com.laconic.hongta.project.model.StageCount;
import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import com.laconic.hongta.project.repository.ProjectRepository;
import com.laconic.hongta.project.service.ProjectService;
import com.laconic.hongta.project.validation.ProjectValidator;
import com.laconic.hongta.store.service.StoreService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectServiceImpl implements ProjectService {

    private static final String JOB_EXTRAS = "job-extras";
    private static final String PROJECTS_STORE = "projects";

    private final ProjectRepository projects;
    private final ProjectValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;
    private final StoreService store;

    public ProjectServiceImpl(
            ProjectRepository projects,
            ProjectValidator validator,
            AccessGuard access,
            ActivityService activity,
            StoreService store) {
        this.projects = projects;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
        this.store = store;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProjectResponse> search(String query, String stage, String orderType, Long customerId, Integer yearNo, String status, boolean issuesOnly, int page, int size) {
        access.requirePage("list");
        var result = projects.search(Db.blankToNull(query), Db.blankToNull(stage), Db.blankToNull(orderType), customerId, yearNo, Db.blankToNull(status), issuesOnly ? "Y" : null, page, size);
        boolean money = access.canSeeAmount();
        return new PageResponse<>(result.items().stream().map(row -> ProjectResponse.from(row, money, List.of())).toList(), result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectResponse get(long projectId) {
        access.requirePage("list");
        return view(require(projectId));
    }

    @Override
    @Transactional
    public ProjectResponse create(ProjectRequest request) {
        access.requireCap("create");
        validator.validate(request);
        String actor = access.current().email();
        long id = projects.insert(toModel(0, request, actor), actor);
        activity.record("create", "project", Long.toString(id), "Create project");
        return view(require(id));
    }

    @Override
    @Transactional
    public ProjectResponse update(long projectId, ProjectRequest request) {
        Project existing = require(projectId);
        assertCanEdit(existing);
        validator.validate(request);
        projects.update(toModel(projectId, request, access.current().email()), access.current().email());
        activity.record("update", "project", Long.toString(projectId), "Update project");
        return view(require(projectId));
    }

    @Override
    @Transactional
    public ProjectResponse saveStage(long projectId, StageRequest request) {
        assertCanEdit(require(projectId));
        validator.validateStage(request.stageCode());
        projects.saveStage(projectId, request.stageCode().trim(), Db.blankToNull(request.statusCode()), Db.blankToNull(request.statusNote()), Db.blankToNull(request.assigneeName()), access.current().email());
        activity.record("stage", "project", Long.toString(projectId), request.stageCode());
        return view(require(projectId));
    }

    @Override
    @Transactional
    public ProjectResponse close(long projectId, CloseRequest request) {
        Project existing = require(projectId);
        assertCanEdit(existing);
        validator.validateClose(request.closeStatus());
        LocalDate closeDate = request.closeDate() == null ? LocalDate.now() : request.closeDate();
        String actor = access.current().email();
        projects.close(projectId, request.closeStatus().trim(), closeDate, actor);
        projects.syncOrderClose(existing.orderId(), request.closeStatus().trim(), closeDate, actor);
        activity.record("close", "project", Long.toString(projectId), request.closeStatus());
        return view(require(projectId));
    }

    @Override
    @Transactional
    public ProjectResponse cancel(long projectId, CancelRequest request) {
        access.requireCap("cancelOrder");
        require(projectId);
        projects.cancel(projectId, request.cancelStatus().trim(), access.current().email());
        activity.record("cancel", "project", Long.toString(projectId), request.cancelStatus());
        return view(require(projectId));
    }

    @Override
    @Transactional
    public ProjectResponse pin(long projectId, PinRequest request) {
        access.requireCap("pinPriority");
        require(projectId);
        projects.pin(projectId, Db.yn(request.pinFlag()), Db.blankToNull(request.pinNote()), access.current().email());
        return view(require(projectId));
    }

    @Override
    @Transactional
    public void delete(long projectId) {
        access.requireCap("delete");
        require(projectId);
        projects.softDelete(projectId, access.current().email());
        activity.record("delete", "project", Long.toString(projectId), "Soft delete project");
    }

    @Override
    @Transactional(readOnly = true)
    public List<StageCount> pipeline() {
        access.requirePage("board");
        return projects.pipeline();
    }

    @Override
    @Transactional(readOnly = true)
    public List<OutstandingRow> outstanding(Integer yearNo, Long customerId) {
        access.requirePage("outstanding");
        List<OutstandingRow> rows = projects.outstanding(yearNo, customerId);
        if (access.canSeeAmount()) {
            return rows;
        }
        return rows.stream().map(row -> new OutstandingRow(row.bucket(), row.customerName(), row.year(), null, row.jobs())).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<CommissionResponse> commission(LocalDate start, LocalDate end) {
        access.requirePage("commission");
        LocalDate from = start;
        LocalDate to = end;
        if (from == null || to == null) {
            LocalDate today = LocalDate.now();
            int offset = today.getDayOfMonth() >= 26 ? 0 : -1;
            from = today.withDayOfMonth(26).plusMonths(offset);
            to = from.plusMonths(1).minusDays(1);
        }
        String owner = access.current().hasCap("editAllOrders") ? null : access.current().email();
        boolean money = access.canSeeAmount();
        return projects.commission(from, to, owner).stream().map(row -> new CommissionResponse(
                row.projectId(), row.eoNo(), row.ownerName(), row.soDate(), row.ivDate(), within(row.soDate(), row.ivDate()),
                money ? row.amount() : null)).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectResponse> capexGr() {
        access.requirePage("workflow");
        boolean money = access.canSeeAmount();
        return projects.capexGr().stream().map(row -> ProjectResponse.from(row, money, List.of())).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectResponse> urgent() {
        access.requirePage("issues");
        boolean money = access.canSeeAmount();
        return projects.urgent(HongtaConstants.STUCK_WARN_DAYS).stream().map(row -> ProjectResponse.from(row, money, List.of())).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public RrCounts rr() {
        access.requirePage("qtrriv");
        return projects.rr();
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkPathResponse> workPath() {
        access.requirePage("workpath");
        return projects.workPath().stream()
                .map(row -> WorkPathResponse.from(row, HongtaConstants.STAGE_SLA.get(row.stage())))
                .toList();
    }

    @Override
    @Transactional
    public Map<String, Object> printReroute(long projectId, String itemId, PrintRerouteRequest request) {
        Project project = require(projectId);
        assertCanEdit(project);
        if (isCancelled(project)) {
            throw new BusinessException("Cancelled jobs cannot be rerouted");
        }

        JobExtrasBundle extras = loadJobExtras(projectId);
        List<Object> qtItems = PrintRerouteSupport.asList(extras.body().get("qtItems"));
        int index = resolveItemIndex(qtItems, itemId);
        if (index < 0 || index >= qtItems.size()) {
            throw new NotFoundException("QT item not found");
        }

        Map<String, Object> item = PrintRerouteSupport.asMap(qtItems.get(index));
        String stamp = PrintRerouteSupport.routingStamp(Map.of(
                "outsource", item.get("outsource"),
                "gfx", item.get("gfx"),
                "prodSteps", item.get("prodSteps"),
                "printReroute", item.get("printReroute")));
        if (request.expectedStamp() != null
                && !request.expectedStamp().isBlank()
                && !request.expectedStamp().equals(stamp)) {
            throw new BusinessException("รายการถูกแก้ไขโดยผู้อื่นแล้ว กรุณารีเฟรชแล้วลองใหม่");
        }

        Map<String, Object> patched = PrintRerouteSupport.reroutePrintItem(
                item,
                request.diecut(),
                request.reason(),
                access.current().email(),
                Instant.now().toString());
        qtItems.set(index, patched);

        Map<String, Object> next = new LinkedHashMap<>(extras.body());
        next.put("id", extras.docKey());
        next.put("qtItems", qtItems);
        next.put("updatedAt", Instant.now().toString());
        Map<String, Object> saved = store.save(extras.collection(), extras.docKey(), next);
        activity.record("print-reroute", "project", Long.toString(projectId), request.reason());
        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PrintReroutePendingResponse> printReroutePending() {
        access.requirePage("list");
        List<PrintReroutePendingResponse> out = new ArrayList<>();
        PageResponse<Map<String, Object>> page = store.list(JOB_EXTRAS, 1, 20000);
        for (Map<String, Object> doc : page.items()) {
            if (!PrintRerouteSupport.hasPendingPrintReroute(doc)) {
                continue;
            }
            String projectId = String.valueOf(doc.getOrDefault("id", ""));
            List<Map<String, Object>> pendingItems = new ArrayList<>();
            for (Object row : PrintRerouteSupport.asList(doc.get("qtItems"))) {
                Map<String, Object> item = PrintRerouteSupport.asMap(row);
                if (PrintRerouteSupport.pendingPrintReroute(item)) {
                    pendingItems.add(item);
                }
            }
            if (pendingItems.isEmpty()) {
                continue;
            }
            String eoNo = stringVal(doc.get("eoNo"));
            String customerName = stringVal(doc.get("customerName"));
            if (projectId.matches("\\d+")) {
                var opt = projects.findById(Long.parseLong(projectId));
                if (opt.isPresent()) {
                    Project p = opt.get();
                    if (isCancelled(p)) {
                        continue;
                    }
                    out.add(new PrintReroutePendingResponse(
                            projectId,
                            eoNo.isEmpty() ? stringVal(p.eoNo()) : eoNo,
                            customerName.isEmpty() ? stringVal(p.customerName()) : customerName,
                            pendingItems));
                    continue;
                }
            }
            out.add(new PrintReroutePendingResponse(projectId, eoNo, customerName, pendingItems));
        }
        return out;
    }

    private JobExtrasBundle loadJobExtras(long projectId) {
        String key = Long.toString(projectId);
        try {
            Map<String, Object> body = store.get(JOB_EXTRAS, key);
            return new JobExtrasBundle(JOB_EXTRAS, key, new LinkedHashMap<>(body));
        } catch (NotFoundException ignored) {
            // fall through
        }
        try {
            Map<String, Object> body = store.get(PROJECTS_STORE, key);
            return new JobExtrasBundle(PROJECTS_STORE, key, new LinkedHashMap<>(body));
        } catch (NotFoundException ignored) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("id", key);
            empty.put("qtItems", new ArrayList<>());
            return new JobExtrasBundle(JOB_EXTRAS, key, empty);
        }
    }

    private int resolveItemIndex(List<Object> qtItems, String itemId) {
        if (itemId == null || itemId.isBlank()) {
            return -1;
        }
        for (int i = 0; i < qtItems.size(); i++) {
            Map<String, Object> item = PrintRerouteSupport.asMap(qtItems.get(i));
            if (itemId.equals(String.valueOf(item.get("id")))) {
                return i;
            }
        }
        try {
            int index = Integer.parseInt(itemId.trim());
            if (index >= 0 && index < qtItems.size()) {
                return index;
            }
        } catch (NumberFormatException ignored) {
            // not an index
        }
        return -1;
    }

    private boolean isCancelled(Project project) {
        String cancel = project.cancelStatus();
        if (cancel != null && !cancel.isBlank() && !"N".equalsIgnoreCase(cancel) && !"none".equalsIgnoreCase(cancel)) {
            return true;
        }
        return "cancelled".equalsIgnoreCase(stringVal(project.projectStatus()));
    }

    private static String stringVal(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private record JobExtrasBundle(String collection, String docKey, Map<String, Object> body) {
    }

    private ProjectResponse view(Project row) {
        List<StageResponse> stages = projects.stages(row.projectId()).stream().map(StageResponse::from).toList();
        return ProjectResponse.from(row, access.canSeeAmount(), stages);
    }

    private Project require(long projectId) {
        return projects.findById(projectId).orElseThrow(() -> new NotFoundException("Project not found"));
    }

    private void assertCanEdit(Project project) {
        access.requireCap("edit");
        HongtaPrincipal user = access.current();
        if (!user.hasCap("editAllOrders") && project.ownerEmail() != null && !project.ownerEmail().equalsIgnoreCase(user.email())) {
            throw new ForbiddenException("You can edit only your own jobs");
        }
    }

    private boolean within(LocalDate soDate, LocalDate ivDate) {
        return soDate != null && ivDate != null && !ivDate.isAfter(soDate.plusMonths(HongtaConstants.COMMISSION_MONTHS));
    }

    private Project toModel(long id, ProjectRequest request, String actor) {
        BigDecimal amount = request.amount();
        BigDecimal vat = request.vatAmount();
        BigDecimal wht = request.whtAmount();
        BigDecimal net = request.netAmount();
        if (amount != null && vat == null) {
            vat = amount.multiply(HongtaConstants.VAT_RATE).setScale(2, RoundingMode.HALF_UP);
            wht = amount.multiply(HongtaConstants.WHT_RATE).setScale(2, RoundingMode.HALF_UP);
            net = amount.add(vat).subtract(wht);
        }
        String owner = Db.blankToNull(request.ownerEmail());
        if (owner == null) {
            owner = actor;
        }
        return new Project(id, request.orderId(), Db.blankToNull(request.eoNo()), Db.blankToNull(request.orderType()), request.customerId(), Db.blankToNull(request.customerCode()), Db.blankToNull(request.customerName()), Db.blankToNull(request.quotationRefNo()), Db.blankToNull(request.invoiceNo()), Db.blankToNull(request.billingNo()), Db.blankToNull(request.paymentCode()), Db.blankToNull(request.srNo()), Db.blankToNull(request.aiNo()), Db.blankToNull(request.capexNo()), Db.blankToNull(request.grNo()), Db.blankToNull(request.poNo()), Db.blankToNull(request.closeStatus()), request.closeDate(), Db.blankToNull(request.closeBy()), request.balanceAmount(), request.amount(), vat, wht, net, Db.blankToNull(request.currentStage()), Db.blankToNull(request.projectStatus()), Db.yn(request.issueFlag()), Db.blankToNull(request.issueNote()), Db.yn(request.pinFlag()), Db.blankToNull(request.pinNote()), owner, Db.blankToNull(request.ownerName()), request.soDate(), request.ivDate(), Db.blankToNull(request.installStatus()), request.installDate(), Db.yn(request.needSiteVisit()), Db.yn(request.poNeeded()), Db.yn(request.aiNeeded()), Db.yn(request.stepNeeded()), Db.yn(request.cmNeeded()), Db.yn(request.capexNeeded()), Db.yn(request.grNeeded()), Db.yn(request.billingNeeded()), Db.yn(request.srNeeded()), Db.yn(request.drNeeded()), Db.yn(request.sfNeeded()), Db.yn(request.sxNeeded()), Db.blankToNull(request.cancelStatus()), "N", Db.blankToNull(request.remark()), null, null, null, null);
    }
}
