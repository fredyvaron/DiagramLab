package com.diagramlab.backend.module.user.service;

import com.diagramlab.backend.exception.EmailAlreadyExistsException;
import com.diagramlab.backend.module.user.dto.UserCreateRequest;
import com.diagramlab.backend.module.user.dto.UserResponse;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.module.user.mapper.UserMapper;
import com.diagramlab.backend.module.user.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       UserMapper userMapper) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
    }

    @Transactional
    public UserResponse create(UserCreateRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new EmailAlreadyExistsException(email);
        }
        User user = new User(
                request.name().trim(),
                email,
                passwordEncoder.encode(request.password())
        );
        return userMapper.toResponse(userRepository.save(user));
    }
}
