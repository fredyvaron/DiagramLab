package com.diagramlab.backend.module.user.mapper;

import com.diagramlab.backend.module.user.dto.UserResponse;
import com.diagramlab.backend.module.user.entity.User;
import org.springframework.stereotype.Component;

@Component
public class UserMapper {

    public UserResponse toResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getCreatedAt()
        );
    }
}
