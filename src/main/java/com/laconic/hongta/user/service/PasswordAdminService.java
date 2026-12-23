package com.laconic.hongta.user.service;

import java.util.Map;

public interface PasswordAdminService {

    Map<String, Object> handle(String action, String uid);
}
