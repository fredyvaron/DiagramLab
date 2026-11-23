package com.diagramlab.backend.module.user.repository;

import java.util.Optional;
import java.util.UUID;

import com.diagramlab.backend.module.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);
}
