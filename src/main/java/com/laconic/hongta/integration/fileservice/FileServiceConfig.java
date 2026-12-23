package com.laconic.hongta.integration.fileservice;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(FileServiceProperties.class)
public class FileServiceConfig {
}
