# Spec: posts-interactions-frontend（帖子详情页社区互动前端集成）

> **Capability**: posts-interactions-frontend
> **Change**: 2026-09-16-posts-interactions-frontend
> **Version**: 1.0.0
> **Last Updated**: 2026-09-16
> **Related**: proposal.md / design.md / tasks.md
> **后端契约来源**: [`../../specs/posts-interactions/spec.md`](../../../../specs/posts-interactions/spec.md)（不修改，仅引用）

## Purpose

The `posts-interactions-frontend` capability integrates the backend `posts-interactions` endpoints into the public post detail page at `/community/post/[id]`. Anonymous visitors see read-only vote counts and comments; authenticated visitors can cast votes, toggle favorites, publish comments, soft-delete their own comments, and have all interaction counts update reactively via React Query invalidation. The `GET /api/users/me/favorites` endpoint is wired at the hook layer for the current change, with the dedicated favorites-list page UI scheduled for a follow-up change.

## ADDED Requirements

### Requirement: Detail-Page Vote Bar

The system MUST render a vote bar on the post detail page with an UP button, a DOWN button, the current upvote and downvote counts, and a visual highlight of the viewer's current vote (if any). Anonymous viewers see the counts but any click on either button MUST redirect to `/login?redirect=<encoded current pathname>` without making a backend call. Authenticated viewers MUST trigger the three-state vote behavior (create / cancel / switch) defined in `posts-interactions §投票` and the bar MUST reflect the resulting state without a manual page refresh.

#### Scenario: Anonymous Viewer Sees Vote Bar

- **WHEN** an anonymous viewer opens `/community/post/1` (post has 3 upvotes, 1 downvote)
- **THEN** the page renders a VoteBar component
- **AND** the UP button shows the label "3"
- **AND** the DOWN button shows the label "1"
- **AND** neither button is visually highlighted (no userVote)

#### Scenario: Anonymous Click Redirects To Login

- **WHEN** an anonymous viewer clicks the UP button
- **THEN** the browser navigates to `/login?redirect=%2Fcommunity%2Fpost%2F1`
- **AND** no `POST /api/posts/1/vote` request is issued
- **AND** after successful login and automatic redirect back, the VoteBar re-renders with the user's vote state from the server

#### Scenario: Authenticated User Casts First Upvote

- **WHEN** user A opens `/community/post/1` and clicks UP for the first time
- **THEN** a `POST /api/posts/1/vote` request is sent with body `{ voteType: "up" }`
- **AND** the response data is reflected in the VoteBar (UP highlighted, count +1)
- **AND** the underlying `usePostQuery(1)` cache is invalidated so the detail page PostVO.userVote === "up" and PostVO.upCount === 4

#### Scenario: Authenticated User Cancels Existing Upvote

- **WHEN** user A has upvoted post 1 and clicks UP again
- **THEN** the response data.userVote === null
- **AND** the UP button is no longer highlighted
- **AND** the UP count decreases by 1

#### Scenario: Authenticated User Switches Vote Direction

- **WHEN** user A has upvoted post 1 and clicks DOWN
- **THEN** the response data.userVote === "down"
- **AND** the DOWN button is highlighted, the UP button is not
- **AND** the UP count decreases by 1, the DOWN count increases by 1

#### Scenario: Vote Mutation Error Surfaces Inline

- **WHEN** the `POST /api/posts/1/vote` request returns a non-200 envelope (e.g. 404 missing post)
- **THEN** an inline error message is shown beneath the VoteBar using the `AuthErrorBanner` component with `variant="error"`
- **AND** the previous vote state in the UI is preserved (no optimistic write that could desync)

---

### Requirement: Detail-Page Favorite Toggle

The system MUST render a favorite toggle button on the post detail page. When the viewer is not authenticated, any click MUST redirect to `/login?redirect=<encoded current pathname>` without making a backend call. When the viewer is authenticated, the button MUST call `POST /api/posts/{postId}/favorite` and toggle between favorited (filled star + count) and not favorited (outline star + count) states per `posts-interactions §收藏 toggle`.

#### Scenario: Anonymous Viewer Sees Toggle

- **WHEN** an anonymous viewer opens `/community/post/1` (currently 7 favorites)
- **THEN** the page renders a FavoriteToggle component showing an outline star and the label "7"
- **AND** clicking the star navigates to `/login?redirect=%2Fcommunity%2Fpost%2F1`

#### Scenario: Authenticated User Adds Favorite

- **WHEN** user A is not yet a favoriter of post 1 and clicks the favorite button
- **THEN** a `POST /api/posts/1/favorite` request is sent
- **AND** on success the button renders a filled star and the label "8"
- **AND** the underlying `usePostQuery(1)` cache is invalidated so PostVO.userFavorited === true and PostVO.favoriteCount === 8

#### Scenario: Authenticated User Removes Favorite

- **WHEN** user A is already a favoriter and clicks the favorite button again
- **THEN** the button renders an outline star and the label "7"
- **AND** the underlying `usePostQuery(1)` cache is invalidated so PostVO.userFavorited === false

#### Scenario: Favorite Toggle Error Surfaces Inline

- **WHEN** the toggle request fails with a non-200 envelope
- **THEN** an inline `AuthErrorBanner` displays the backend error message
- **AND** the previous star state is preserved

---

### Requirement: Detail-Page Comment Section

The system MUST render a comment section beneath the post body containing: (a) a paginated list of top-level comments with author nickname, content, and timestamp, (b) a "view replies" toggle per top-level comment that loads and displays nested replies (capped at 50 per `posts-interactions §评论查询`), (c) a composer for publishing a new top-level comment, and (d) a soft-delete button visible only to the comment's author. The system MUST also support replying to a top-level comment by switching the composer into reply mode and passing `parentCommentId`. Soft-delete MUST call `DELETE /api/comments/{id}` and the deleted comment MUST disappear from the list on the next cache invalidation without a manual refresh.

#### Scenario: Anonymous Viewer Sees Comment List

- **WHEN** an anonymous viewer opens `/community/post/1` (has 5 top-level comments)
- **THEN** the page renders a CommentSection with 5 comment items
- **AND** each item shows the author nickname, content, and creation timestamp
- **AND** the composer is hidden (or replaced with a "Sign in to comment" CTA that redirects to login)

#### Scenario: Authenticated User Publishes Top-Level Comment

- **WHEN** user A types "Great post!" in the composer and submits
- **THEN** a `POST /api/posts/1/comments` request is sent with body `{ content: "Great post!", parentCommentId: null }`
- **AND** on success the new comment appears at the top of the comment list
- **AND** the underlying `usePostQuery(1)` cache is invalidated so PostVO.commentCount increases by 1

#### Scenario: Authenticated User Replies To Top-Level Comment

- **WHEN** user A clicks the "Reply" action under comment #10 and types "+1" and submits
- **THEN** a `POST /api/posts/1/comments` request is sent with body `{ content: "+1", parentCommentId: 10 }`
- **AND** on success the reply appears in the expanded replies list of comment #10
- **AND** comment #10 shows an updated reply count

#### Scenario: Authenticated Author Soft-Deletes Own Comment

- **WHEN** user A authored comment #10 and clicks the delete action
- **THEN** a `DELETE /api/comments/10` request is sent
- **AND** on success comment #10 disappears from the comment list
- **AND** the underlying `usePostQuery(1)` cache is invalidated so PostVO.commentCount decreases by 1 (only if no nested replies exist)

#### Scenario: Non-Author Cannot See Delete Button

- **WHEN** user B views comment #10 (authored by user A)
- **THEN** no delete action is rendered for comment #10

#### Scenario: Inline Confirm Dialog Replaces Browser Native Prompt

- **WHEN** user A clicks the delete affordance on their own comment
- **THEN** the page renders an inline confirm group (`Delete this comment?` + `Yes, delete` + `Cancel`) with `role="alertdialog"` and `aria-label="Confirm delete comment"`
- **AND** the system MUST NOT invoke the browser native `window.confirm` dialog
- **AND** the inline confirm MUST be dismissable by clicking `Cancel`, by clicking the comment delete affordance again, or by pressing `Esc`

#### Scenario: Author Soft-Deletes Own Reply

- **WHEN** user A authored reply #42 (parentCommentId=10) and clicks the reply's delete affordance
- **THEN** a `DELETE /api/comments/42` request is sent
- **AND** on success the reply disappears from the expanded replies list of comment #10
- **AND** the underlying `usePostQuery(1)` cache is invalidated so PostVO.commentCount decreases by 1
- **AND** non-authors MUST NOT see a delete affordance on any reply

#### Scenario: Delete Mutation Loading And Error State

- **WHEN** user A has confirmed a comment or reply delete and the `DELETE /api/comments/{id}` request is in-flight
- **THEN** the confirm group's primary action button shows the label `Deleting…` and is disabled
- **AND** on a non-200 envelope response the inline `AuthErrorBanner` displays the backend error message
- **AND** the comment / reply MUST remain in the list (no optimistic removal that could desync on failure)

#### Scenario: Comment Too Long Rejected Client-Side

- **WHEN** user A types a comment exceeding 2000 characters
- **THEN** the composer disables the submit button
- **AND** displays an inline character count "2001 / 2000" with an error style

#### Scenario: Comment Mutation Error Surfaces Inline

- **WHEN** the comment publish / delete request fails with a non-200 envelope
- **THEN** an inline `AuthErrorBanner` displays the backend error message
- **AND** the composer text is preserved for retry (publish error only)

---

### Requirement: React Query Cache Consistency

The system MUST use React Query mutation `onSuccess` callbacks to invalidate the relevant query keys so that the post detail page reflects new interaction state without the component manually calling `refetch()`. Specifically: comment mutations MUST invalidate both `KEYS.comments.list(postId)` and `KEYS.posts.detail(postId)`; vote and favorite mutations MUST invalidate `KEYS.posts.detail(postId)`. Components MUST NOT call `usePostQuery(id).refetch()` after a successful mutation.

#### Scenario: Comment Publish Auto-Refreshes List

- **WHEN** a `POST /api/posts/1/comments` mutation succeeds
- **THEN** the `KEYS.comments.list(postId)` query is invalidated
- **AND** the comment list re-fetches automatically within one render tick
- **AND** the new comment item appears without the user pressing a "Refresh" button

#### Scenario: Vote Auto-Refreshes Post Detail Counts

- **WHEN** a `POST /api/posts/1/vote` mutation succeeds
- **THEN** the `KEYS.posts.detail(1)` query is invalidated
- **AND** the next render of the detail page reads the fresh `PostVO.upCount / downCount / userVote` from the server
- **AND** no `refetch()` call appears in the component code

#### Scenario: Favorite Toggle Auto-Refreshes Post Detail

- **WHEN** a `POST /api/posts/1/favorite` mutation succeeds
- **THEN** the `KEYS.posts.detail(1)` query is invalidated
- **AND** the next render of the detail page reads the fresh `PostVO.favoriteCount / userFavorited` from the server

---

### Requirement: My Favorites Hook Readiness

The system MUST expose a `useMyFavoritesQuery(page, pageSize)` React Query hook backed by `GET /api/users/me/favorites` and MUST NOT render a UI surface for the favorites list in this change. The hook MUST enforce authentication (the underlying endpoint requires JWT per `posts-interactions §我的收藏列表`); anonymous callers MUST receive a 401 envelope and the hook MUST surface the error without redirecting.

#### Scenario: Authenticated User Fetches My Favorites

- **WHEN** user A is authenticated and any component invokes `useMyFavoritesQuery(1, 20)`
- **THEN** a `GET /api/users/me/favorites?page=1&pageSize=20` request is sent
- **AND** the hook returns `{ data: FavoritesPage, isLoading, error }` per React Query conventions
- **AND** the data respects the `posts-interactions §我的收藏列表` ordering (most recently favorited first)

#### Scenario: Anonymous Caller Receives 401 Error

- **WHEN** an anonymous viewer invokes `useMyFavoritesQuery(1, 20)`
- **THEN** the hook state is `isError: true` with the backend 401 envelope as the error
- **AND** no redirect to `/login` occurs at the hook layer (redirect is the caller's responsibility when this hook is later wired to a UI)

#### Scenario: No Favorites List Page In This Change

- **WHEN** reviewing the change diff
- **THEN** no new route under `app/community/me/favorites` exists
- **AND** no new component in `app/community/` renders a favorites list
- **AND** the hook is exported solely for consumption by a future change

---

**版本**: 1.0.0
**最后更新**: 2026-09-16
**关联**: `proposal.md` / `design.md` / `tasks.md` / [`../../specs/posts-interactions/spec.md`](../../../../specs/posts-interactions/spec.md)（后端契约来源）