package com.laconic.hongta.phase2.rounds;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.phase2.JobExtrasFacade;
import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import com.laconic.hongta.project.repository.ProjectRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InstallRoundsService {

    private final JobExtrasFacade extras;
    private final ProjectRepository projects;
    private final AccessGuard access;
    private final ActivityService activity;

    public InstallRoundsService(
            JobExtrasFacade extras, ProjectRepository projects, AccessGuard access, ActivityService activity) {
        this.extras = extras;
        this.projects = projects;
        this.access = access;
        this.activity = activity;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> timeline(long projectId) {
        access.requirePage("list");
        require(projectId);
        JobExtrasFacade.Bundle bundle = extras.load(projectId);
        return InstallRoundsSupport.visitTimeline(bundle.body());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> purchasingQueues(long projectId) {
        access.requirePage("list");
        require(projectId);
        JobExtrasFacade.Bundle bundle = extras.load(projectId);
        Map<String, Object> body = bundle.body();
        List<?> assignments = PrintRerouteSupport.asList(body.get("installAssignments"));
        List<Map<String, Object>> timeline = InstallRoundsSupport.visitTimeline(body);
        List<Map<String, Object>> awaitingInstaller = new ArrayList<>();
        List<Map<String, Object>> awaitingInstall = new ArrayList<>();
        List<Map<String, Object>> wageEntry = new ArrayList<>();
        for (Map<String, Object> visit : timeline) {
            if (InstallRoundsSupport.roundAwaitingInstaller(visit, assignments)) {
                awaitingInstaller.add(visit);
            }
            if (InstallRoundsSupport.roundAwaitingInstall(visit, assignments)) {
                awaitingInstall.add(visit);
            }
            if (InstallRoundsSupport.roundNeedsWageEntry(visit, assignments)) {
                wageEntry.add(visit);
            }
        }
        return Map.of(
                "timeline", timeline,
                "awaitingInstaller", awaitingInstaller,
                "awaitingInstall", awaitingInstall,
                "wageEntry", wageEntry);
    }

    @Transactional
    public Map<String, Object> upsertRound(long projectId, Map<String, Object> request) {
        access.requireCap("edit");
        require(projectId);
        JobExtrasFacade.Bundle bundle = extras.load(projectId);
        Map<String, Object> body = new LinkedHashMap<>(bundle.body());
        List<Object> rounds = new ArrayList<>(PrintRerouteSupport.asList(body.get("installRounds")));
        String id = String.valueOf(request.getOrDefault("id", "")).trim();
        Map<String, Object> round = new LinkedHashMap<>(request);
        if (id.isEmpty()) {
            id = "ir-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
            round.put("id", id);
            round.put("seq", rounds.size() + 1);
            round.put("createdAt", Instant.now().toString());
            round.put("createdBy", access.current().email());
            rounds.add(round);
        } else {
            boolean found = false;
            for (int i = 0; i < rounds.size(); i++) {
                Map<String, Object> existing = PrintRerouteSupport.asMap(rounds.get(i));
                if (id.equals(String.valueOf(existing.get("id")))) {
                    Map<String, Object> merged = new LinkedHashMap<>(existing);
                    merged.putAll(request);
                    merged.put("id", id);
                    merged.put("updatedAt", Instant.now().toString());
                    merged.put("updatedBy", access.current().email());
                    rounds.set(i, merged);
                    found = true;
                    break;
                }
            }
            if (!found) {
                round.put("id", id);
                rounds.add(round);
            }
        }
        body.put("installRounds", rounds);
        Map<String, Object> saved = extras.save(new JobExtrasFacade.Bundle(bundle.collection(), bundle.docKey(), body));
        activity.record("install-round", "project", Long.toString(projectId), id);
        return saved;
    }

    @Transactional
    public Map<String, Object> setRoundStatus(long projectId, String roundId, Map<String, Object> request) {
        access.requireCap("edit");
        require(projectId);
        JobExtrasFacade.Bundle bundle = extras.load(projectId);
        Map<String, Object> body = new LinkedHashMap<>(bundle.body());
        List<Object> rounds = new ArrayList<>(PrintRerouteSupport.asList(body.get("installRounds")));
        boolean found = false;
        for (int i = 0; i < rounds.size(); i++) {
            Map<String, Object> existing = PrintRerouteSupport.asMap(rounds.get(i));
            if (roundId.equals(String.valueOf(existing.get("id")))) {
                Map<String, Object> merged = new LinkedHashMap<>(existing);
                if (request.containsKey("done")) {
                    merged.put("done", request.get("done"));
                }
                if (request.containsKey("status")) {
                    merged.put("status", request.get("status"));
                }
                merged.put("updatedAt", Instant.now().toString());
                merged.put("updatedBy", access.current().email());
                rounds.set(i, merged);
                found = true;
                break;
            }
        }
        if (!found) {
            throw new NotFoundException("Install round not found");
        }
        body.put("installRounds", rounds);
        Map<String, Object> saved = extras.save(new JobExtrasFacade.Bundle(bundle.collection(), bundle.docKey(), body));
        activity.record("install-round-status", "project", Long.toString(projectId), roundId);
        return saved;
    }

    private void require(long projectId) {
        projects.findById(projectId).orElseThrow(() -> new NotFoundException("Project not found"));
    }
}
