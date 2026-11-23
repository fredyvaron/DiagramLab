package com.diagramlab.backend.module.share.mapper;

import com.diagramlab.backend.module.share.dto.ShareResponse;
import com.diagramlab.backend.module.share.entity.DiagramShare;
import org.springframework.stereotype.Component;

@Component
public class DiagramShareMapper {

    static final String PUBLIC_PATH = "/api/v1/shared/";

    public ShareResponse toResponse(DiagramShare share) {
        return new ShareResponse(
                share.getId(),
                share.getToken(),
                share.getRole(),
                PUBLIC_PATH + share.getToken(),
                share.getExpiresAt()
        );
    }
}
