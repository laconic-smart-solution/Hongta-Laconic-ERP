package com.laconic.hongta.pettylink.repository;

import com.laconic.hongta.pettylink.model.PettySecret;
import java.util.Optional;

public interface PettySecretRepository {

    Optional<PettySecret> find(String token);

    void save(PettySecret secret);
}
