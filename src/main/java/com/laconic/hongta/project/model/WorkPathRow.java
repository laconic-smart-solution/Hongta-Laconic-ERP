package com.laconic.hongta.project.model;

import java.time.LocalDate;

public record WorkPathRow(long projectId, String eoNo, String stage, String customerName, LocalDate soDate, Long ageDays) {
}
