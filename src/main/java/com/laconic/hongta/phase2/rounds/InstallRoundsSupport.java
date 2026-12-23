package com.laconic.hongta.phase2.rounds;

import com.laconic.hongta.project.printreroute.PrintRerouteSupport;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Chronological displayNo for install visits; keeps seq unchanged. */
public final class InstallRoundsSupport {

    private InstallRoundsSupport() {
    }

    public static List<Map<String, Object>> visitTimeline(Map<String, Object> project) {
        List<Map<String, Object>> visits = new ArrayList<>();

        Map<String, Object> main = new LinkedHashMap<>();
        main.put("kind", "main");
        main.put("seq", 0);
        main.put("id", "main");
        main.put("date", firstNonBlank(project.get("installDate"), project.get("soDate")));
        main.put("type", firstNonBlank(project.get("installMainType"), "install"));
        main.put("source", project);
        visits.add(main);

        int i = 0;
        for (Object row : PrintRerouteSupport.asList(project.get("installRounds"))) {
            Map<String, Object> round = PrintRerouteSupport.asMap(row);
            Map<String, Object> visit = new LinkedHashMap<>(round);
            visit.put("kind", "round");
            visit.put("seq", round.getOrDefault("seq", ++i));
            visit.put("id", round.getOrDefault("id", "r" + i));
            visit.put("date", firstNonBlank(round.get("date"), round.get("installDate")));
            visit.put("type", firstNonBlank(round.get("type"), "install"));
            visits.add(visit);
        }

        List<Map<String, Object>> sorted = new ArrayList<>(visits);
        sorted.sort(Comparator
                .comparing((Map<String, Object> v) -> blankDateSortKey(String.valueOf(v.getOrDefault("date", ""))))
                .thenComparingInt(v -> ((Number) v.getOrDefault("seq", 0)).intValue()));

        int display = 1;
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> visit : sorted) {
            Map<String, Object> copy = new LinkedHashMap<>(visit);
            copy.put("displayNo", display++);
            out.add(copy);
        }
        return out;
    }

    public static boolean roundAwaitingInstaller(Map<String, Object> round, List<?> assignments) {
        if (PrintRerouteSupport.truthy(round.get("done"))) {
            return false;
        }
        List<Map<String, Object>> rows = assignmentsForRound(round, assignments);
        if (rows.isEmpty()) {
            return true;
        }
        return rows.stream().anyMatch(a -> !assignmentSettled(a));
    }

    public static boolean roundAwaitingInstall(Map<String, Object> round, List<?> assignments) {
        if (PrintRerouteSupport.truthy(round.get("done"))) {
            return false;
        }
        List<Map<String, Object>> rows = assignmentsForRound(round, assignments);
        if (rows.isEmpty()) {
            return false;
        }
        return rows.stream().anyMatch(a -> !assignmentSettled(a));
    }

    public static boolean roundNeedsWageEntry(Map<String, Object> round, List<?> assignments) {
        if (PrintRerouteSupport.truthy(round.get("done"))) {
            return false;
        }
        List<Map<String, Object>> rows = assignmentsForRound(round, assignments);
        return rows.stream().anyMatch(a ->
                !PrintRerouteSupport.truthy(a.get("free"))
                        && !assignmentSettled(a)
                        && (a.get("amount") == null || number(a.get("amount")) == 0));
    }

    private static List<Map<String, Object>> assignmentsForRound(Map<String, Object> round, List<?> assignments) {
        String roundId = String.valueOf(round.getOrDefault("id", ""));
        Object seq = round.get("seq");
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object row : PrintRerouteSupport.asList(assignments)) {
            Map<String, Object> a = PrintRerouteSupport.asMap(row);
            String forRound = String.valueOf(a.getOrDefault("forRound", a.getOrDefault("roundId", "")));
            Object roundSeq = a.getOrDefault("roundSeq", a.get("installRoundSeq"));
            if (("main".equals(round.get("kind")) || "0".equals(String.valueOf(round.get("seq"))))
                    && (forRound.isEmpty() || "main".equals(forRound) || "0".equals(forRound))) {
                out.add(a);
                continue;
            }
            if (roundId.equals(forRound) || (seq != null && seq.equals(roundSeq))) {
                out.add(a);
            }
        }
        return out;
    }

    private static boolean assignmentSettled(Map<String, Object> a) {
        if (PrintRerouteSupport.truthy(a.get("paid")) || PrintRerouteSupport.truthy(a.get("settled"))) {
            return true;
        }
        double paidAmount = number(a.get("paidAmount"));
        double amount = number(a.get("amount"));
        return amount > 0 && paidAmount >= amount;
    }

    private static String blankDateSortKey(String date) {
        if (date == null || date.isBlank() || "null".equals(date)) {
            return "9999-99-99";
        }
        return date.length() >= 10 ? date.substring(0, 10) : date;
    }

    private static String firstNonBlank(Object... values) {
        for (Object value : values) {
            if (value != null) {
                String text = String.valueOf(value).trim();
                if (!text.isEmpty() && !"null".equals(text)) {
                    return text;
                }
            }
        }
        return "";
    }

    private static double number(Object value) {
        try {
            return Double.parseDouble(String.valueOf(value));
        } catch (Exception ex) {
            return 0;
        }
    }
}
