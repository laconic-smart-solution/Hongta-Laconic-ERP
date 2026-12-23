package com.laconic.hongta.phase2.erp;

import com.laconic.hongta.common.BusinessException;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Lightweight ERP code generators / validators (material / FG / customer / subcontractor). */
public final class ErpCodeSupport {

    private static final Pattern MAT = Pattern.compile("^[A-Z]{2}[A-Z0-9]{9}$");
    private static final Pattern FG = Pattern.compile("^F[A-Z]{2}[A-Z0-9]{8}$");
    private static final Pattern CUSTOMER = Pattern.compile("^C[0-9]{5,8}$");
    private static final Pattern SUB = Pattern.compile("^S[0-9]{4,8}$");

    private ErpCodeSupport() {
    }

    public static String normalize(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    }

    public static void requireUnique(String code, Set<String> existing) {
        String n = normalize(code);
        if (n.isEmpty()) {
            throw new BusinessException("ERP code is required");
        }
        if (existing.contains(n)) {
            throw new BusinessException("ERP code already exists: " + n);
        }
    }

    public static String buildMaterialCode(String dept, String cat, String matl, String spec7) {
        String code = normalize(dept) + normalize(cat) + normalize(matl) + pad(normalize(spec7), 7);
        if (!MAT.matcher(code).matches()) {
            throw new BusinessException("Invalid material ERP code shape");
        }
        return code;
    }

    public static String buildFgCode(String flow, String matl, String craft, String seg, int seq, String acc, String svc) {
        String code = "F" + normalize(flow) + normalize(matl) + normalize(craft)
                + pad(normalize(seg), 2) + String.format("%02d", seq)
                + normalize(acc) + normalize(svc);
        if (!FG.matcher(code).matches()) {
            throw new BusinessException("Invalid FG ERP code shape");
        }
        return code;
    }

    public static String buildCustomerCode(int sequence) {
        if (sequence < 1) {
            throw new BusinessException("Customer sequence must be >= 1");
        }
        return "C" + String.format("%06d", sequence);
    }

    public static String buildSubcontractorCode(int sequence) {
        if (sequence < 1) {
            throw new BusinessException("Subcontractor sequence must be >= 1");
        }
        return "S" + String.format("%05d", sequence);
    }

    public static void validateKind(String kind, String code) {
        String n = normalize(code);
        boolean ok = switch (kind) {
            case "material" -> MAT.matcher(n).matches();
            case "fg" -> FG.matcher(n).matches();
            case "customer" -> CUSTOMER.matcher(n).matches();
            case "subcontractor" -> SUB.matcher(n).matches();
            default -> false;
        };
        if (!ok) {
            throw new BusinessException("Invalid " + kind + " ERP code");
        }
    }

    public static String generate(String kind, Map<String, Object> body, int nextSeq) {
        return switch (kind) {
            case "material" -> buildMaterialCode(
                    str(body.get("dept")), str(body.get("cat")), str(body.get("matl")), str(body.get("spec")));
            case "fg" -> buildFgCode(
                    str(body.get("flow")),
                    str(body.get("matl")),
                    str(body.get("craft")),
                    str(body.getOrDefault("seg", "00")),
                    nextSeq,
                    str(body.getOrDefault("acc", "Z")),
                    str(body.getOrDefault("svc", "Z")));
            case "customer" -> buildCustomerCode(nextSeq);
            case "subcontractor" -> buildSubcontractorCode(nextSeq);
            default -> throw new BusinessException("Unknown ERP kind");
        };
    }

    private static String pad(String value, int len) {
        String v = value == null ? "" : value;
        if (v.length() > len) {
            return v.substring(0, len);
        }
        return String.format("%-" + len + "s", v).replace(' ', '0');
    }

    private static String str(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }
}
