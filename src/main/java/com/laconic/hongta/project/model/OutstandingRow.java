package com.laconic.hongta.project.model;

import java.math.BigDecimal;

public record OutstandingRow(String bucket, String customerName, Integer year, BigDecimal balance, long jobs) {
}
