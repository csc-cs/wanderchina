package com.wanderchina.posts.web;

import com.wanderchina.auth.dto.ApiResult;
import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.posts.dto.FavoritesPage;
import com.wanderchina.posts.service.FavoriteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * HTTP surface for {@code GET /api/users/me/favorites} of the
 * {@code posts-interactions} capability.
 *
 * <p>Lives outside {@link PostController} because its path root
 * ({@code /api/users/me}) is different from {@code /api/posts}. See the
 * {@code MeController} precedent for "me-only" endpoints.
 */
@RestController
@RequestMapping("/api/users/me")
@Tag(name = "Me", description = "Authenticated user views over their own data.")
public class FavoritesController {

    private static final Logger log = LoggerFactory.getLogger(FavoritesController.class);

    private final FavoriteService favoriteService;

    public FavoritesController(FavoriteService favoriteService) {
        this.favoriteService = favoriteService;
    }

    @GetMapping("/favorites")
    @Operation(summary = "Paged list of posts favorited by the authenticated caller (JWT required). Items are PostVO WITHOUT interaction fields (see spec §Requirement: 我的收藏列表).")
    public ApiResult<FavoritesPage> listFavorites(
            @RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "pageSize", defaultValue = "20") int pageSize) {
        String traceId = currentTraceId();
        if (page < 1 || pageSize < 1 || pageSize > 100) {
            return ApiResult.error(400,
                    "invalid pagination: page>=1, 1<=pageSize<=100", traceId);
        }
        Long userId = currentUserId(traceId);
        return ApiResult.ok(
                favoriteService.listMine(userId, page, pageSize, traceId), traceId);
    }

    // ─── helpers (mirror PostController pattern) ────────────────────────────

    private Long currentUserId(String traceId) {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !a.isAuthenticated() || a.getPrincipal() == null) {
            throw new UnauthorizedException(traceId, "no auth context");
        }
        try {
            return Long.parseLong(a.getPrincipal().toString());
        } catch (NumberFormatException e) {
            log.warn("principal is not a numeric user id: {}", a.getPrincipal());
            throw new UnauthorizedException(traceId, "malformed principal");
        }
    }

    private String currentTraceId() {
        String t = MDC.get("traceId");
        return (t != null && !t.isBlank()) ? t : UUID.randomUUID().toString();
    }
}