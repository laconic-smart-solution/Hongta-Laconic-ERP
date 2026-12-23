package com.laconic.hongta;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class HongtaApiApplication {

    public static void main(String[] args) {
        EnvFile.load();
        SpringApplication.run(HongtaApiApplication.class, args);
    }
}
