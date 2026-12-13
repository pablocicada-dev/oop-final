package com.corporate.repository;

import com.corporate.model.User;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Demonstrates: Polymorphic JPA repository interface querying abstract User hierarchy. */
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);
}
