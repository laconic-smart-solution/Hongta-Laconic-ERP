package com.laconic.hongta.product.model;
public record ProductStep(long stepId, long productId, String stepKey, String stepLabel, String deptName, Integer sortNo, String customFlag) {}
