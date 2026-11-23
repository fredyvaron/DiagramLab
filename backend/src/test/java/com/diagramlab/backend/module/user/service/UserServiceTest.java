package com.diagramlab.backend.module.user.service;

import java.util.UUID;

import com.diagramlab.backend.exception.EmailAlreadyExistsException;
import com.diagramlab.backend.module.user.dto.UserCreateRequest;
import com.diagramlab.backend.module.user.dto.UserResponse;
import com.diagramlab.backend.module.user.entity.User;
import com.diagramlab.backend.module.user.mapper.UserMapper;
import com.diagramlab.backend.module.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private UserMapper userMapper;

    @InjectMocks
    private UserService userService;

    @Test
    void createNormalizesEmailAndHashesPassword() {
        UserCreateRequest request = new UserCreateRequest("  Ana Pérez  ", "  ANA@Example.COM ", "password123");
        when(userRepository.existsByEmail("ana@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("hashed-password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", UUID.randomUUID());
            return saved;
        });
        when(userMapper.toResponse(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            return new UserResponse(saved.getId(), saved.getName(), saved.getEmail(), saved.getCreatedAt());
        });

        UserResponse response = userService.create(request);

        assertEquals("ana@example.com", response.email());
        assertEquals("Ana Pérez", response.name());

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertEquals("ana@example.com", captor.getValue().getEmail());
        assertEquals("Ana Pérez", captor.getValue().getName());
        assertEquals("hashed-password", captor.getValue().getPassword());
    }

    @Test
    void createRejectsDuplicateEmail() {
        when(userRepository.existsByEmail("ana@example.com")).thenReturn(true);
        UserCreateRequest request = new UserCreateRequest("Ana", "ana@example.com", "password123");

        assertThrows(EmailAlreadyExistsException.class, () -> userService.create(request));

        verify(userRepository, never()).save(any(User.class));
        verify(passwordEncoder, never()).encode(any());
    }
}
