package com.diagramlab.backend.security;

import com.diagramlab.backend.exception.ForbiddenException;
import com.diagramlab.backend.module.user.entity.User;
import org.springframework.stereotype.Component;

@Component
public class OwnershipGuard {

    private final AuthenticatedUser authenticatedUser;

    public OwnershipGuard(AuthenticatedUser authenticatedUser) {
        this.authenticatedUser = authenticatedUser;
    }

    public void assertOwner(User owner) {
        if (owner == null || !authenticatedUser.currentUser().getId().equals(owner.getId())) {
            throw new ForbiddenException("El recurso no pertenece al usuario autenticado.");
        }
    }
}
