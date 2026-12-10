# FluentCommunity REST API: research for `n8n-nodes-fluentcommunity`

Written 2026-12-02. This is the build contract for the node: every operation is checked against it, and anything not settled here is listed in §9.

## 0. Sources and how they were used

| Source | Version | Used for |
|---|---|---|
| WPManageNinja/fluent-community-developer-docs, `docs/restapi/` (one page per route, plus one OpenAPI 3 file per route under `public/openapi/`) | commit d6e65b5, 2026-11-26 | Route list, request and response shapes, permissions. The docs say they are source-verified and the responses are recorded from a live install. |
| FluentCommunity free plugin from wordpress.org (`fluent-community.latest-stable.zip`) | 2.16.0 | Tiebreaker: `app/Http/Routes/api.php`, `Modules/Course/Http/course_api.php`, the controllers and `vendor/wpfluent/framework`. Every fact marked "source" below was read there. |
| WPManageNinja n8n nodes API pack (`endpoints/fluentcommunity.tsv`, 2026-11-30) | | Route inventory in §3 and the Pro flags. |
| `otaku-solutions/n8n-nodes-fluentcrm` research and template | 2026-12-02 | Shared WPFluent rules (§1, §2) and the node design this package copies. |

FluentCommunity Pro was not read (not public). Pro routes are taken from the docs only.

## 1. Authentication and connection

### 1.1 Base URL

`{site}/wp-json/fluent-community/v2/...`, or `{site}/?rest_route=/fluent-community/v2/...` on sites with plain permalinks. The namespace is fixed (no constant overrides it, unlike FluentCRM).

### 1.2 Credentials

A WordPress application password over HTTP Basic: the WordPress login name (not the email) and the application password. The site must use HTTPS for WordPress to offer application passwords. Some Apache hosts drop the `Authorization` header; the fix is `SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1` in `.htaccess`. Cookie and `X-WP-Nonce` auth only works inside the browser portal.

### 1.3 Permissions (policies)

FluentCommunity checks its own policies, not WordPress capabilities (docs `restapi/index.md`, source `app/Http/Policies`):

| Policy | Routes | Who passes |
|---|---|---|
| `PortalPolicy` | feeds, comments, reactions, members, notifications, profile, activities, options, search, courses (portal side) | Anyone with portal access whose community profile is active. Every method except `GET` also needs a logged-in user. |
| `SpacePolicy` | spaces, space members, space groups | Portal access, then per-space role checks inside each method (`can_add_member`, `can_view_members`, …). |
| `AdminPolicy` | admin, settings | FluentCommunity's `community_admin` permission. A community admin need not be a WordPress administrator. WordPress users with `manage_options` pass as super admins (`Helper::isSuperAdmin`, filter `fluent_community/super_admin_capability`). |
| `CourseAdminPolicy` | `admin/courses/*` | Course creators, scoped to the courses they manage; `manage_options` passes everything. |
| `ModerationPolicy` (Pro) | moderation reports | Community moderators, with the `content_moderation` feature on. |
| `InvitationPolicy` | invitations | Logged-in portal users; per-space moderator rights checked inside. |

Consequence for the credential test: most `GET` routes also answer a guest, so a request that silently lost its `Authorization` header still gets a 200. The test therefore calls `GET /feeds/bookmarks`, which `PortalPolicy::getBookmarks` only allows for a logged-in user (source).

## 2. API shape (applies to all endpoints)

### 2.1 Size of the surface

321 routes in 24 modules; 128 need FluentCommunity Pro (§3). The node's first version covers 27 of them (§6).

### 2.2 Response envelope and pagination

- Records come wrapped in a key named after the resource: `{ space }`, `{ feed }`, `{ comment }`, `{ course }`, `{ profile }`. Lists are Laravel paginators (`current_page`, `data`, `last_page`, `per_page`, `total`, …) inside a key: `spaces.data`, `members.data`, `students.data`, `courses.data`.
- `page` and `per_page` go in the query string. Paginators read `per_page` from the request in the base model and cap it at 150 (`app/Models/Model.php`); `GET /feeds` caps it at 100 through `Helper::clampPerPage()` and the `fluent_community/max_per_page` filter (source). The node uses 100.
- Exceptions: `GET /feeds` builds its own paginator with `has_more` and an estimated `total` (no count query), so paging must stop on a short page, not on `last_page`. `GET /feeds/{id}/comments` is not paginated at all. `GET /spaces` (the caller's own spaces) is a plain list.
- Writes usually return `{ message, <record> }`. A few return only `{ message }` (Update Space, Add Space Member, Remove Space Member, Add Course Student, every delete); the node reads the record back or returns `{ deleted: true }`.

### 2.3 Filtering, search and sorting

| List | Query parameters (source) |
|---|---|
| `GET /feeds` | `space` (slug), `user_id`, `topic_slug`, `search`, `search_in[]` (default `post_content`), `order_by_type`: `latest` (default, `created_at` desc), `new_activity`, `oldest`, `likes`, `unanswered`, `alphabetical`, `popular`; `disable_sticky=yes`; `status` only for moderators. |
| `GET /members` | `search` (display name, username and other profile text), `sort_by`: `last_activity` (default), `display_name`, `created_at`; `sort_dir` `ASC`/`DESC`; `status` (`active` default, `pending`, `blocked`, `deactivated`; moderators only). |
| `GET /spaces/{slug}/members` | `search`, `status=pending` (join requests), `sort_by`: `created_at` (join date, default), `display_name`, `last_activity`; `sort_dir`. |
| `GET /admin/courses` | `search`, `status` (`published`, `draft`), `topic_slug`, `sort_by=alphabetical` (else newest first). |
| `GET /admin/courses/{id}/students` | `search`, `sort_by` (`created_at` enrolment date default, `display_name`, `last_activity`), `sort_dir`. |
| `GET /spaces/all-spaces` | none besides paging; moderators get every space, others public, private and their own secret spaces. |

### 2.4 Errors

- WPFluent `Response::sendError($data, $code = 422)` turns any code below 400 into 422 (source `vendor/wpfluent/framework/src/WPFluent/Http/Response/Response.php`). Most business failures and many "not found" cases are therefore 422 `{ message }`; some controllers pass 404 or 403 explicitly.
- Validation failures (`$this->validate()`) are 422 with `{ message, errors: { field: { rule: message } } }`.
- Policy failures are WordPress 401/403 `{ code: 'rest_forbidden', message, data: { status } }`.
- `findOrFail()` misses become a 404 or 422 with a message.
- The docs warn that several routes report a business failure as HTTP 200 with only `message`; the shared mapper checks for the expected record key.
- A Pro route on a site without Pro is a WordPress 404 `rest_no_route`.

### 2.5 Rate limits and timeouts

No API rate limit. Creating posts and comments runs the `fluent_community/check_rate_limit/*` actions, which can answer 429 when a site adds limits (source `FeedsController::store`).

### 2.6 Dates

`created_at` and `updated_at` are site time (`current_time('mysql')`), `Y-m-d H:i:s`, no time zone. The trigger compares them as strings.

## 3. Full route inventory

321 routes in 24 modules; 128 need FluentCommunity Pro. ✓ marks a route the node uses in its first version.

#### activity (1)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/activities` | List Activities | Core |

#### admin (46)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/admin/all_space_courses` | List All Space Courses | Core |
|  | `GET` | `/admin/auth-settings` | Get Auth Settings | Core |
|  | `POST` | `/admin/auth-settings` | Save Auth Settings | Pro |
|  | `GET` | `/admin/courses/{course_id}/export/students` | Get Exportable Students | Pro |
|  | `GET` | `/admin/custom-profile-fields` | Get Custom Profile Fields | Pro |
|  | `POST` | `/admin/custom-profile-fields` | Post Save Custom Profile Fields | Pro |
|  | `GET` | `/admin/email-settings` | Get Email Settings | Core |
|  | `POST` | `/admin/email-settings` | Save Email Settings | Core |
|  | `GET` | `/admin/general` | Get General Settings | Core |
|  | `POST` | `/admin/general` | Save General Settings | Core |
|  | `DELETE` | `/admin/license` | Deactivate License Key | Pro |
|  | `GET` | `/admin/license` | Get License Status | Pro |
|  | `POST` | `/admin/license` | Save License Key | Pro |
|  | `POST` | `/admin/links` | Save Sidebar Link | Pro |
|  | `DELETE` | `/admin/links/{id}` | Delete Sidebar Link | Pro |
|  | `GET` | `/admin/managers` | List Admin Managers | Pro |
|  | `POST` | `/admin/managers` | Save Admin Manager | Pro |
|  | `DELETE` | `/admin/managers/{user_id}` | Delete Admin Manager | Pro |
|  | `GET` | `/admin/messaging-setting` | Get Messaging Settings | Pro |
|  | `POST` | `/admin/messaging-setting` | Save Messaging Settings | Pro |
|  | `GET` | `/admin/on-boardings` | Get Onboarding Settings | Core |
|  | `POST` | `/admin/on-boardings` | Save Onboarding Settings | Core |
|  | `POST` | `/admin/on-boardings/change-slug` | Change Portal Slug | Core |
|  | `GET` | `/admin/profile-link-providers` | Get Profile Link Providers | Core |
|  | `POST` | `/admin/profile-link-providers` | Save Profile Link Providers | Core |
|  | `GET` | `/admin/push-settings` | Get Push Settings | Core |
|  | `POST` | `/admin/push-settings` | Post Save Push Settings | Core |
|  | `GET` | `/admin/pwa-settings` | Get PWA Settings | Pro |
|  | `POST` | `/admin/pwa-settings` | Save PWA Settings | Pro |
|  | `DELETE` | `/admin/site-icon` | Delete Remove Site Icon | Core |
|  | `POST` | `/admin/site-icon` | Post Upload Site Icon | Core |
|  | `GET` | `/admin/storage-settings` | Get Storage Settings | Pro |
|  | `POST` | `/admin/storage-settings` | Save Storage Settings | Core |
|  | `GET` | `/admin/topics` | List Topics | Pro |
|  | `POST` | `/admin/topics` | Save Topics | Pro |
|  | `POST` | `/admin/topics/config` | Save Topic Config | Pro |
|  | `POST` | `/admin/topics/reorder` | Post Reorder Topics | Pro |
|  | `DELETE` | `/admin/topics/{topic_id}` | Delete Topic | Pro |
|  | `GET` | `/admin/user-badges` | List User Badges | Pro |
|  | `POST` | `/admin/user-badges` | Save User Badges | Pro |
|  | `GET` | `/admin/users` | Search Admin Users | Pro |
|  | `GET` | `/admin/webhooks` | List Webhooks | Pro |
|  | `POST` | `/admin/webhooks` | Save Webhook | Pro |
|  | `DELETE` | `/admin/webhooks/{id}` | Delete Webhook | Pro |
|  | `GET` | `/admin/welcome-banner` | Get Admin Welcome Banner | Core |
|  | `POST` | `/admin/welcome-banner` | Save Admin Welcome Banner | Core |

#### cart (5)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `POST` | `/cart/products/create` | Create Cart Product | Core |
|  | `GET` | `/cart/products/search` | Search Cart Products | Core |
|  | `DELETE` | `/cart/spaces/{spaceId}/paywalls` | Delete Space Paywall | Core |
|  | `GET` | `/cart/spaces/{spaceId}/paywalls` | List Space Paywalls | Core |
|  | `POST` | `/cart/spaces/{spaceId}/paywalls` | Create Space Paywall | Core |

#### certificates (32)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `POST` | `/admin/certificates/images` | Post Upload Image | Pro |
|  | `GET` | `/admin/certificates/issued` | Get List Issued | Pro |
|  | `GET` | `/admin/certificates/issued/{id}/manual` | Get Manual | Pro |
|  | `PUT` | `/admin/certificates/issued/{id}/manual` | Put Update Manual | Pro |
|  | `POST` | `/admin/certificates/issued/{id}/reinstate` | Post Reinstate | Pro |
|  | `POST` | `/admin/certificates/issued/{id}/reissue` | Post Reissue | Pro |
|  | `POST` | `/admin/certificates/issued/{id}/revoke` | Post Revoke | Pro |
|  | `POST` | `/admin/certificates/issued/{id}/suspend` | Post Suspend | Pro |
|  | `GET` | `/admin/certificates/manual` | Get List Manual | Pro |
|  | `POST` | `/admin/certificates/manual` | Post Issue Manual | Pro |
|  | `GET` | `/admin/certificates/manual/fields` | Get Manual Fields | Pro |
|  | `GET` | `/admin/certificates/templates` | Get List Templates | Pro |
|  | `POST` | `/admin/certificates/templates` | Post Create Template | Pro |
|  | `DELETE` | `/admin/certificates/templates/{id}` | Delete Template | Pro |
|  | `GET` | `/admin/certificates/templates/{id}` | Get Template | Pro |
|  | `PUT` | `/admin/certificates/templates/{id}` | Put Update Template | Pro |
|  | `POST` | `/admin/certificates/templates/{id}/publish` | Post Publish Template | Pro |
|  | `GET` | `/admin/certificates/users/lookup` | Get Lookup User | Pro |
|  | `GET` | `/admin/courses/{course_id}/certificate-backfill` | Get Backfill Summary | Pro |
|  | `POST` | `/admin/courses/{course_id}/certificate-backfill` | Post Backfill | Pro |
|  | `GET` | `/admin/courses/{course_id}/certificate-settings` | Get Course Settings | Pro |
|  | `POST` | `/admin/courses/{course_id}/certificate-settings` | Post Save Course Settings | Pro |
|  | `GET` | `/certificates/mine` | Get Mine | Pro |
|  | `GET` | `/certificates/mine/{credential}` | Get Mine Detail | Pro |
|  | `GET` | `/certificates/mine/{credential}/open-badge` | Get Credential | Pro |
|  | `GET` | `/certificates/open-badges/holder/{credential}` | Get Holder Credential | Pro |
|  | `GET` | `/certificates/open-badges/issuer` | Get Issuer | Pro |
|  | `GET` | `/certificates/open-badges/keys/{kid}` | Get Public Key | Pro |
|  | `GET` | `/certificates/open-badges/status/{listNumber}` | Get Status List | Pro |
|  | `GET` | `/certificates/verify/{credential}` | Get Verify | Pro |
|  | `PUT` | `/certificates/{credential}/visibility` | Put Update Visibility | Pro |
|  | `GET` | `/profile/{username}/certificates` | Get Profile Certificates | Pro |

#### comments (8)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/admin/courses/{course_id}/comments` | Get Course Comments | Core |
| ✓ | `GET` | `/comments/{id}` | Get Comment | Core |
| ✓ | `GET` | `/feeds/{feed_id}/comments` | List Feed Comments | Core |
| ✓ | `POST` | `/feeds/{feed_id}/comments` | Create Comment | Core |
| ✓ | `DELETE` | `/feeds/{feed_id}/comments/{comment_id}` | Delete Comment | Core |
|  | `PATCH` | `/feeds/{feed_id}/comments/{comment_id}` | Patch Comment | Core |
| ✓ | `POST` | `/feeds/{feed_id}/comments/{comment_id}` | Update Comment | Core |
|  | `GET` | `/profile/{username}/comments` | Get Comments | Core |

#### course-reviews (7)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/admin/course-reviews` | List All Reviews | Pro |
|  | `GET` | `/admin/course-reviews/courses` | List Reviewed Courses | Pro |
|  | `GET` | `/admin/course-reviews/settings` | Get Review Settings | Pro |
|  | `POST` | `/admin/course-reviews/settings` | Save Review Settings | Pro |
|  | `GET` | `/courses/{course_id}/reviews` | List Course Reviews | Pro |
|  | `POST` | `/courses/{course_id}/reviews` | Save Course Review | Pro |
|  | `DELETE` | `/courses/{course_id}/reviews/{review_id}` | Delete Course Review | Pro |

#### courses (55)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
| ✓ | `GET` | `/admin/courses` | List Admin Courses | Core |
|  | `POST` | `/admin/courses` | Create Course | Core |
|  | `DELETE` | `/admin/courses/{course_id}` | Delete Course | Core |
| ✓ | `GET` | `/admin/courses/{course_id}` | Get Admin Course | Core |
|  | `PUT` | `/admin/courses/{course_id}` | Update Course | Core |
|  | `PUT` | `/admin/courses/{course_id}/copy-section` | Copy Course Section | Core |
|  | `POST` | `/admin/courses/{course_id}/duplicate` | Duplicate Course | Core |
|  | `GET` | `/admin/courses/{course_id}/export/quiz-results` | Get Exportable Quiz Results | Pro |
|  | `GET` | `/admin/courses/{course_id}/instructors/search` | Search Course Instructors | Core |
|  | `GET` | `/admin/courses/{course_id}/lessons` | List Course Lessons | Core |
|  | `POST` | `/admin/courses/{course_id}/lessons` | Create Course Lesson | Core |
|  | `DELETE` | `/admin/courses/{course_id}/lessons/{lesson_id}` | Delete Course Lesson | Core |
|  | `GET` | `/admin/courses/{course_id}/lessons/{lesson_id}` | Get Course Lesson | Core |
|  | `PATCH` | `/admin/courses/{course_id}/lessons/{lesson_id}` | Patch Course Lesson | Core |
|  | `PUT` | `/admin/courses/{course_id}/lessons/{lesson_id}` | Update Course Lesson | Core |
|  | `POST` | `/admin/courses/{course_id}/lessons/{lesson_id}/duplicate` | Post Duplicate Lesson | Core |
|  | `POST` | `/admin/courses/{course_id}/links` | Update Course Links | Core |
|  | `PUT` | `/admin/courses/{course_id}/lockscreens` | Update Course Lockscreen Settings | Pro |
|  | `GET` | `/admin/courses/{course_id}/meta-settings` | Get Course Meta Settings | Core |
|  | `PUT` | `/admin/courses/{course_id}/move-lesson` | Move Course Lesson | Core |
|  | `GET` | `/admin/courses/{course_id}/quiz-results` | List Course Quiz Results | Pro |
|  | `POST` | `/admin/courses/{course_id}/quiz-results/{quiz_id}` | Update Course Quiz Result | Pro |
|  | `POST` | `/admin/courses/{course_id}/quiz-results/{quiz_id}/extra-attempt` | Post Allow Extra Attempt | Pro |
|  | `POST` | `/admin/courses/{course_id}/quiz-results/{quiz_id}/grade` | Post Grade Quiz Result | Pro |
|  | `GET` | `/admin/courses/{course_id}/sections` | List Course Sections | Core |
|  | `POST` | `/admin/courses/{course_id}/sections` | Create Course Section | Core |
|  | `PATCH` | `/admin/courses/{course_id}/sections/indexes` | Reindex Course Sections | Core |
|  | `DELETE` | `/admin/courses/{course_id}/sections/{section_id}` | Delete Course Section | Core |
|  | `GET` | `/admin/courses/{course_id}/sections/{section_id}` | Get Course Section | Core |
|  | `PATCH` | `/admin/courses/{course_id}/sections/{section_id}` | Patch Course Section | Core |
|  | `PUT` | `/admin/courses/{course_id}/sections/{section_id}` | Update Course Section | Core |
|  | `PATCH` | `/admin/courses/{course_id}/sections/{section_id}/indexes` | Reindex Course Lessons | Core |
| ✓ | `GET` | `/admin/courses/{course_id}/students` | List Course Students | Core |
| ✓ | `POST` | `/admin/courses/{course_id}/students` | Add Course Student | Core |
|  | `POST` | `/admin/courses/{course_id}/students/bulk-add` | Post Bulk Add Students | Pro |
|  | `POST` | `/admin/courses/{course_id}/students/bulk-import` | Post Bulk Import Students | Pro |
|  | `POST` | `/admin/courses/{course_id}/students/resolve-crm-tag` | Post Resolve CRM Tag Course | Pro |
|  | `POST` | `/admin/courses/{course_id}/students/schedule` | Post Schedule Students | Core |
| ✓ | `DELETE` | `/admin/courses/{course_id}/students/{student_id}` | Remove Course Student | Core |
|  | `DELETE` | `/admin/courses/{course_id}/students/{student_id}/progress` | Delete Reset Student Progress | Core |
|  | `GET` | `/admin/courses/{course_id}/users/search` | Search Course Users | Core |
|  | `GET` | `/admin/courses/{course_id}/welcome-banner` | Get Course Welcome Banner Settings | Pro |
|  | `POST` | `/admin/courses/{course_id}/welcome-banner` | Post Update Course Welcome Banner Settings | Pro |
|  | `GET` | `/courses` | List Courses | Core |
|  | `GET` | `/courses/all-courses` | List All Courses | Core |
|  | `GET` | `/courses/{course_id}` | Get Course | Core |
|  | `POST` | `/courses/{course_id}/enroll` | Enroll Course | Core |
|  | `PUT` | `/courses/{course_id}/lessons/{lesson_id}/completion` | Update Lesson Completion | Core |
|  | `GET` | `/courses/{course_id}/lessons/{lesson_id}/quiz/result` | Get Lesson Quiz Result | Pro |
|  | `POST` | `/courses/{course_id}/lessons/{lesson_id}/quiz/start` | Post Start Quiz | Pro |
|  | `POST` | `/courses/{course_id}/lessons/{lesson_id}/quiz/submit` | Submit Lesson Quiz | Pro |
|  | `POST` | `/courses/{course_id}/lessons/{lesson_id}/video-watched` | Post Mark Lesson Video Watched | Core |
|  | `DELETE` | `/courses/{course_id}/progress` | Delete Reset My Progress | Core |
|  | `GET` | `/courses/{course_slug}/by-slug` | Get Course By Slug | Core |
|  | `GET` | `/courses/{course_slug}/lessons/{lesson_slug}/by-slug` | Get Lesson By Slug | Core |

#### documents (4)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/documents` | List Documents | Pro |
|  | `POST` | `/documents/delete` | Delete Document | Pro |
|  | `POST` | `/documents/update` | Update Document | Pro |
|  | `POST` | `/documents/upload` | Upload Document | Pro |

#### feeds (19)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
| ✓ | `GET` | `/feeds` | List Feeds | Core |
| ✓ | `POST` | `/feeds` | Create Feed | Core |
|  | `POST` | `/feeds/batch` | Batch Fetch Feeds | Core |
| ✓ | `GET` | `/feeds/bookmarks` | List Bookmarks | Core |
|  | `GET` | `/feeds/links` | Get Feed Links | Core |
|  | `POST` | `/feeds/links` | Update Feed Links | Core |
|  | `POST` | `/feeds/markdown-preview` | Render Markdown Preview | Core |
|  | `GET` | `/feeds/oembed` | Get OEmbed | Core |
|  | `GET` | `/feeds/ticker` | Get Feed Ticker | Core |
|  | `GET` | `/feeds/ticker-updates` | Get Ticker Updates | Core |
|  | `GET` | `/feeds/welcome-banner` | Get Welcome Banner | Core |
| ✓ | `DELETE` | `/feeds/{feed_id}` | Delete Feed | Core |
|  | `PATCH` | `/feeds/{feed_id}` | Patch Feed | Core |
| ✓ | `POST` | `/feeds/{feed_id}` | Update Feed | Core |
| ✓ | `GET` | `/feeds/{feed_id}/by-id` | Get Feed By ID | Core |
|  | `GET` | `/feeds/{feed_slug}/by-slug` | Get Feed By Slug | Core |
|  | `GET` | `/scheduled-posts` | List Scheduled Posts | Pro |
|  | `POST` | `/scheduled-posts/publish/{feed_id}` | Publish Scheduled Post | Pro |
|  | `PUT` | `/scheduled-posts/{feed_id}` | Reschedule Post | Pro |

#### giphy (1)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/giphy` | Search Giphy | Pro |

#### insights (4)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/insights/cards/{card}` | Get Card | Core |
|  | `GET` | `/insights/cards/{card}/export` | Get Export | Core |
|  | `GET` | `/insights/pages` | Get Pages | Core |
|  | `GET` | `/insights/pages/{page}` | Get Page | Core |

#### invitations (5)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/invitations` | List Invitations | Core |
|  | `POST` | `/invitations` | Create Invitation | Core |
|  | `POST` | `/invitations/link` | Create Invitation Link | Core |
|  | `DELETE` | `/invitations/{invitation_id}` | Delete Invitation | Core |
|  | `POST` | `/invitations/{invitation_id}/resend` | Resend Invitation | Core |

#### leaderboard (3)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/admin/leaderboards/levels` | Get Leaderboard Levels | Pro |
|  | `POST` | `/admin/leaderboards/levels` | Save Leaderboard Levels | Pro |
|  | `GET` | `/leaderboard` | List Leaderboard | Pro |

#### media (6)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `POST` | `/feeds/media-upload` | Post Handle Media Upload | Core |
|  | `DELETE` | `/feeds/{feed_id}/media-preview` | Delete Media Preview | Core |
|  | `POST` | `/fluent-player/audio-media/{media_id}` | Post Update Audio Meta | Core |
|  | `GET` | `/fluent-player/video-content/{media_id}` | Get Video Content | Core |
|  | `POST` | `/fluent-player/video-upload` | Upload Video | Core |
|  | `GET` | `/media-gallery/{spaceSlug}` | List Gallery Media | Pro |

#### members (12)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
| ✓ | `GET` | `/members` | List Members | Core |
| ✓ | `PATCH` | `/members/{user_id}` | Update Member | Core |
|  | `GET` | `/members/{user_id}/content-summary` | Get Content Summary | Core |
|  | `POST` | `/members/{user_id}/moderation-note` | Post Save Moderation Note | Core |
|  | `POST` | `/members/{user_id}/purge-content` | Post Purge Content | Core |
|  | `POST` | `/members/{user_id}/quick-actions` | Post Update Quick Actions | Core |
| ✓ | `GET` | `/spaces/{spaceSlug}/members` | List Space Members | Core |
| ✓ | `POST` | `/spaces/{spaceSlug}/members` | Add Space Member | Core |
|  | `POST` | `/spaces/{spaceSlug}/members/bulk-add` | Post Bulk Add Members | Pro |
|  | `POST` | `/spaces/{spaceSlug}/members/bulk-import` | Post Bulk Import Members | Pro |
| ✓ | `POST` | `/spaces/{spaceSlug}/members/remove` | Remove Space Member | Core |
|  | `POST` | `/spaces/{spaceSlug}/members/resolve-crm-tag` | Post Resolve CRM Tag Space | Pro |

#### migrations (4)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/migrations` | List Available Migrations | Core |
|  | `GET` | `/migrations/buddypress/config` | Get Buddypress Migration Config | Core |
|  | `POST` | `/migrations/buddypress/start` | Start Buddypress Migration | Core |
|  | `GET` | `/migrations/buddypress/status` | Get Buddypress Migration Status | Core |

#### notifications (6)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/notifications` | List Notifications | Core |
|  | `POST` | `/notifications/mark-all-read` | Mark All Notifications Read | Core |
|  | `POST` | `/notifications/mark-read/{feed_id}/by-feed-id` | Mark Notifications Read By Feed | Core |
|  | `POST` | `/notifications/mark-read/{notification_id}` | Mark Notification Read | Core |
|  | `POST` | `/notifications/mark-read/{notification_id}/single` | Post Mark Single As Read | Core |
|  | `GET` | `/notifications/unread` | List Unread Notifications | Core |

#### options (3)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/options/app-vars` | Get App Vars | Core |
|  | `GET` | `/options/menu-items` | Get Menu Items | Core |
|  | `GET` | `/options/sidebar-menu-html` | Get Sidebar Menu HTML | Core |

#### profile (23)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `POST` | `/profile/{userId}/toggle-follow` | Toggle Profile Follow | Pro |
| ✓ | `GET` | `/profile/{username}` | Get Profile | Core |
|  | `POST` | `/profile/{username}` | Update Profile | Core |
|  | `PUT` | `/profile/{username}` | Patch Profile | Core |
|  | `POST` | `/profile/{username}/block` | Block Profile User | Pro |
|  | `GET` | `/profile/{username}/blocked-users` | List Profile Blocked Users | Pro |
|  | `POST` | `/profile/{username}/change-password` | Post Change Password | Core |
|  | `GET` | `/profile/{username}/courses` | Get Courses | Core |
|  | `GET` | `/profile/{username}/crm-contact` | Get Contact | Pro |
|  | `POST` | `/profile/{username}/crm-contact/lists` | Post Update Lists | Pro |
|  | `POST` | `/profile/{username}/crm-contact/tags` | Post Update Tags | Pro |
|  | `GET` | `/profile/{username}/crm-options` | Get Options | Pro |
|  | `POST` | `/profile/{username}/follow` | Follow Profile User | Pro |
|  | `GET` | `/profile/{username}/followers` | List Profile Followers | Pro |
|  | `GET` | `/profile/{username}/followings` | List Profile Followings | Pro |
|  | `GET` | `/profile/{username}/memberships` | List Profile Memberships | Core |
|  | `POST` | `/profile/{username}/notification` | Toggle Profile Notification | Pro |
|  | `GET` | `/profile/{username}/notification-preferences` | Get Notification Preferences | Core |
|  | `POST` | `/profile/{username}/notification-preferences` | Save Notification Preferences | Core |
|  | `POST` | `/profile/{username}/reconfirm-email` | Post Reconfirm Email | Core |
|  | `GET` | `/profile/{username}/spaces` | List Profile Spaces | Core |
|  | `POST` | `/profile/{username}/unblock` | Unblock Profile User | Pro |
|  | `POST` | `/profile/{username}/unfollow` | Unfollow Profile User | Pro |

#### reactions (7)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/comments/{comment_id}/reactions` | List Comment Reactions | Core |
|  | `POST` | `/feeds/{feed_id}/apps/survey-vote` | Cast Survey Vote | Core |
|  | `GET` | `/feeds/{feed_id}/apps/survey-voters/{option_slug}` | List Survey Voters | Core |
|  | `POST` | `/feeds/{feed_id}/comments/{comment_id}/reactions` | Toggle Comment Reaction | Core |
|  | `POST` | `/feeds/{feed_id}/react` | Toggle Feed Reaction | Core |
|  | `GET` | `/feeds/{feed_id}/reactions` | List Feed Reactions | Core |
|  | `POST` | `/feeds/{feed_id}/reactions/toggle` | Post Add Or Remove Post React | Core |

#### reports (5)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `POST` | `/moderation/config` | Save Moderation Config | Pro |
|  | `POST` | `/moderation/report` | Create Moderation Report | Pro |
|  | `GET` | `/moderation/reports` | List Moderation Reports | Pro |
|  | `DELETE` | `/moderation/reports/{report_id}` | Delete Moderation Report | Pro |
|  | `PUT` | `/moderation/reports/{report_id}` | Update Moderation Report | Pro |

#### search (1)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/search` | Get Search | Core |

#### settings (29)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/settings/color-config` | Get Color Config | Core |
|  | `POST` | `/settings/color-config` | Save Color Config | Pro |
|  | `GET` | `/settings/crm-tagging-config` | Get CRM Tagging Config | Core |
|  | `POST` | `/settings/crm-tagging-config` | Save CRM Tagging Config | Pro |
|  | `GET` | `/settings/customization-settings` | Get Customization Settings | Core |
|  | `POST` | `/settings/customization-settings` | Save Customization Settings | Core |
|  | `GET` | `/settings/features` | Get Feature Settings | Core |
|  | `POST` | `/settings/features` | Save Feature Settings | Core |
|  | `GET` | `/settings/fluent-event-settings` | Get Fluent Event Settings | Core |
|  | `POST` | `/settings/fluent-event-settings` | Post Update Fluent Event Settings | Core |
|  | `GET` | `/settings/fluent-player-settings` | Get Fluent Player Settings | Core |
|  | `POST` | `/settings/fluent-player-settings` | Save Fluent Player Settings | Core |
|  | `GET` | `/settings/followers/config` | Get Followers Settings | Pro |
|  | `POST` | `/settings/followers/config` | Save Followers Settings | Pro |
|  | `GET` | `/settings/getting-started` | Get Getting Started | Core |
|  | `POST` | `/settings/getting-started` | Post Update Getting Started | Core |
|  | `POST` | `/settings/install_plugin` | Install Plugin | Core |
|  | `GET` | `/settings/mcp` | Get MCP Settings | Core |
|  | `POST` | `/settings/mcp` | Save MCP Settings | Core |
|  | `POST` | `/settings/mcp/enable-hub` | Enable MCP Hub | Core |
|  | `POST` | `/settings/mcp/install-adapter` | Install MCP Adapter | Core |
|  | `GET` | `/settings/menu-settings` | Get Menu Settings | Core |
|  | `POST` | `/settings/menu-settings` | Save Menu Settings | Core |
|  | `GET` | `/settings/privacy-settings` | Get Privacy Settings | Core |
|  | `POST` | `/settings/privacy-settings` | Save Privacy Settings | Core |
|  | `GET` | `/settings/reorder` | Get Order Items | Core |
|  | `POST` | `/settings/reorder` | Post Save Order | Core |
|  | `GET` | `/settings/snippets-settings` | Get Snippets Settings | Pro |
|  | `POST` | `/settings/snippets-settings` | Save Snippets Settings | Pro |

#### spaces (35)

| | Method | Path | Summary | Edition |
|---|---|---|---|---|
|  | `GET` | `/spaces` | List Spaces | Core |
| ✓ | `POST` | `/spaces` | Create Space | Core |
| ✓ | `GET` | `/spaces/all-spaces` | List All Spaces | Core |
|  | `GET` | `/spaces/discover` | Discover Spaces | Core |
|  | `GET` | `/spaces/space_groups` | List Space Groups | Core |
|  | `POST` | `/spaces/space_groups` | Create Space Group | Core |
|  | `PATCH` | `/spaces/space_groups/move-space` | Move Space | Core |
|  | `PATCH` | `/spaces/space_groups/re-index` | Reindex Space Groups | Core |
|  | `PATCH` | `/spaces/space_groups/re-index-spaces` | Reindex Spaces | Core |
|  | `DELETE` | `/spaces/space_groups/{id}` | Delete Space Group | Core |
|  | `PUT` | `/spaces/space_groups/{id}` | Update Space Group | Core |
|  | `GET` | `/spaces/users/search` | Search Space Users | Core |
|  | `DELETE` | `/spaces/{spaceId}/by-id` | Delete Space By ID | Core |
|  | `PUT` | `/spaces/{spaceId}/by-id` | Update Space By ID | Core |
| ✓ | `DELETE` | `/spaces/{spaceSlug}` | Delete Space By Slug | Core |
| ✓ | `GET` | `/spaces/{spaceSlug}/by-slug` | Get Space By Slug | Core |
| ✓ | `PUT` | `/spaces/{spaceSlug}/by-slug` | Update Space By Slug | Core |
|  | `GET` | `/spaces/{spaceSlug}/email-pref` | Get Email Pref | Core |
|  | `POST` | `/spaces/{spaceSlug}/email-pref` | Post Update Email Pref | Core |
|  | `POST` | `/spaces/{spaceSlug}/join` | Join Space | Core |
|  | `POST` | `/spaces/{spaceSlug}/leave` | Leave Space | Core |
|  | `POST` | `/spaces/{spaceSlug}/links` | Update Space Links | Core |
|  | `GET` | `/spaces/{spaceSlug}/lockscreens` | Get Space Lockscreens | Core |
|  | `PUT` | `/spaces/{spaceSlug}/lockscreens` | Update Space Lockscreen Settings | Pro |
|  | `POST` | `/spaces/{spaceSlug}/mark-seen` | Post Mark Seen | Core |
|  | `GET` | `/spaces/{spaceSlug}/meta-settings` | Get Space Meta Settings | Core |
|  | `GET` | `/spaces/{spaceSlug}/pages` | List Space Pages | Pro |
|  | `POST` | `/spaces/{spaceSlug}/pages` | Create Space Page | Pro |
|  | `PATCH` | `/spaces/{spaceSlug}/pages/re-index` | Patch Re Index | Pro |
|  | `DELETE` | `/spaces/{spaceSlug}/pages/{pageId}` | Delete Space Page | Pro |
|  | `PUT` | `/spaces/{spaceSlug}/pages/{pageId}` | Update Space Page | Pro |
|  | `POST` | `/spaces/{spaceSlug}/pages/{pageId}/duplicate` | Post Duplicate | Pro |
|  | `GET` | `/spaces/{spaceSlug}/pages/{pageSlug}` | Get Space Page | Pro |
|  | `GET` | `/spaces/{spaceSlug}/primary-menu` | Get Primary Menu | Core |
|  | `POST` | `/spaces/{spaceSlug}/primary-menu` | Post Update Primary Menu | Core |

## 4. Events for an n8n trigger node

### 4.1 What FluentCommunity offers

- No outgoing webhooks and no route to subscribe to events, in free or Pro (docs; API pack §1).
- FluentCommunity Pro has **incoming** webhooks only: a URL that creates a user and adds them to spaces or courses. That is an action an n8n HTTP Request node can call, not a trigger.
- PHP hooks exist (`fluent_community/feed/created`, `fluent_community/comment_added`, `fluent_community/space/joined`, …) but reaching n8n from them needs a WordPress plugin or FluentCRM automations, which is out of scope for this package.

### 4.2 Trigger design

Polling, one generic poller for every event:

| Event | Request | Order |
|---|---|---|
| New Member | `GET /members?sort_by=created_at&sort_dir=DESC` | newest profile first |
| New Post | `GET /feeds?order_by_type=latest&disable_sticky=yes` (optional `space`) | `created_at` desc |
| New Space Member | `GET /spaces/{slug}/members?sort_by=created_at&sort_dir=DESC` | join date desc |

Cursor: the newest `created_at` seen plus the IDs seen at that second (`created_at` has one-second resolution, and member rows have no increasing ID: an old WordPress user can get a community profile today). A record is new when its `created_at` is later than the cursor, or equal to it with an ID not yet seen. Paging stops at the first page that reaches an older record. First activation sets the cursor and emits nothing; a manual run returns the newest record.

Post IDs: `id`. Member IDs: `user_id`. Space member IDs: the pivot row `id`.

A New Comment event needs a route that lists comments across the community; there is none (§9.5). Dropped (Chowderr, 2026-12-05).

## 5. Gotchas

1. **Spaces are addressed by slug.** `GET`, `PUT` and `DELETE` all take the slug. By-ID twins (`PUT/DELETE /spaces/{id}/by-id`) resolve the ID to the slug and call the same code. The node's Space picker stores the slug.
2. **Create Space nests its fields under `space`** (`$request->get('space')`), even though the OpenAPI file also lists flat `title`, `slug` and `privacy`. `privacy` is required: `public`, `private` or `secret`. The slug comes from `slug` or the title and must be unique.
3. **Update Space nests its fields under `data`** and returns `{ message, redirect_url }` without the space. A blank title is refused; a taken slug is refused. The node reads the space back after updating, using the new slug when one was sent.
4. **Delete Space cascades**: every post, comment, reaction and membership in it is deleted.
5. **Posts are "feeds" in the API.** Create needs `message`; `space` is a slug (or `__self__post__` for the author's own profile when global posts are on). Spaces with `topic_required` reject posts without `topic_ids`. The same text in the same space within seven days is refused as a duplicate.
6. **Update Post needs `message` again** (`sanitizeAndValidateData` requires it) and is a `POST`, not a `PUT`. The node requires the message on Update, as the route does (2026-12-04: no pre-read, per the no-workarounds rule). Leaving `title` out clears it when post titles are turned on (`sanitizeAndValidateData` sets it from the request, empty or not), and leaving `topic_ids` out clears the topics in spaces that don't require one (`FeedsController::update`). The node's field descriptions say so.
7. **Update Comment needs `comment` again.** Same approach: `GET /comments/{id}?context=edit`.
8. **Comments are not paginated.** The node applies Limit itself.
9. **Members have two keys.** Profile routes use the username (`/profile/{username}`); member writes use the WordPress user ID (`PATCH /members/{user_id}`); space-member and course-student writes take `user_id` in the body and create the community profile on the fly. The node has a Member picker (username) and a User picker (WordPress user ID).
10. **Update Member status ignores unknown values** and still reports success; the node offers only `active`, `pending`, `blocked`.
11. **Add Space Member is also "change role"**: an existing pending member is approved, an active member gets the new role, and the same role again is refused.
12. **Remove Course Student deletes the student's progress.**
13. **`GET /feeds` excludes posts in spaces the caller isn't a member of**, and posts by blocked or deactivated members. The credential's user should be a community admin for the trigger and Get Many to see everything.
14. **Guests get data too.** Many `GET` routes answer without a login, so a lost `Authorization` header looks like a permissions gap, not a 401 (§1.3).

## 6. Resource → operation map

Generated from the node description for 0.3.0 (2026-12-06). It covers 191 of the 197 free routes in `fluentcommunity-routes.json`. The six left out need Pro in practice: the invitation routes (the free plugin never registers `InvitationModule`) and `POST /admin/storage-settings` (refuses without Pro). Path tokens are node parameters.

| Resource | Operation | Route |
|---|---|---|
| Activity | Get Many | `GET /activities` |
| Comment | Add Reaction | `POST /feeds/{postId}/comments/{commentId}/reactions` |
|  | Create | `POST /feeds/{postId}/comments` |
|  | Delete | `DELETE /feeds/{postId}/comments/{commentId}` |
|  | Get | `GET /comments/{commentId}` |
|  | Get Many | `GET /feeds/{postId}/comments` |
|  | Get Reactions | `GET /comments/{commentId}/reactions` |
|  | Remove Reaction | `POST /feeds/{postId}/comments/{commentId}/reactions` |
|  | Update | `POST /feeds/{postId}/comments/{commentId}` |
|  | Update Settings | `PATCH /feeds/{postId}/comments/{commentId}` |
| Community | Get App Variables | `GET /options/app-vars` |
|  | Get Feed Links | `GET /feeds/links` |
|  | Get Menu Items | `GET /options/menu-items` |
|  | Get Sidebar Menu HTML | `GET /options/sidebar-menu-html` |
|  | Get Welcome Banner | `GET /feeds/welcome-banner` |
|  | Search | `GET /search` |
|  | Update Feed Links | `POST /feeds/links` |
| Course | Create | `POST /admin/courses` |
|  | Delete | `DELETE /admin/courses/{courseId}` |
|  | Duplicate | `POST /admin/courses/{courseId}/duplicate` |
|  | Enroll | `POST /courses/{courseId}/enroll` |
|  | Get | `GET /admin/courses/{courseId}` |
|  | Get Catalog | `GET /courses` |
|  | Get Comments | `GET /admin/courses/{courseId}/comments` |
|  | Get Instructor Candidates | `GET /admin/courses/{courseId}/instructors/search` |
|  | Get Many | `GET /admin/courses` |
|  | Get Meta Settings | `GET /admin/courses/{courseId}/meta-settings` |
|  | Get Published | `GET /courses/all-courses` |
|  | Get Student View | `GET /courses/{courseId}` |
|  | Get by Slug | `GET /courses/{courseSlug}/by-slug` |
|  | Reset My Progress | `DELETE /courses/{courseId}/progress` |
|  | Update | `PUT /admin/courses/{courseId}` |
|  | Update Links | `POST /admin/courses/{courseId}/links` |
| Course Lesson | Complete | `PUT /courses/{courseId}/lessons/{lessonId}/completion` |
|  | Create | `POST /admin/courses/{courseId}/lessons` |
|  | Delete | `DELETE /admin/courses/{courseId}/lessons/{lessonId}` |
|  | Duplicate | `POST /admin/courses/{courseId}/lessons/{lessonId}/duplicate` |
|  | Get | `GET /admin/courses/{courseId}/lessons/{lessonId}` |
|  | Get Many | `GET /admin/courses/{courseId}/lessons` |
|  | Get by Slug | `GET /courses/{courseSlug}/lessons/{lessonSlug}/by-slug` |
|  | Mark Video Watched | `POST /courses/{courseId}/lessons/{lessonId}/video-watched` |
|  | Move | `PUT /admin/courses/{courseId}/move-lesson` |
|  | Replace | `PUT /admin/courses/{courseId}/lessons/{lessonId}` |
|  | Update | `PATCH /admin/courses/{courseId}/lessons/{lessonId}` |
| Course Section | Copy to Course | `PUT /admin/courses/{courseId}/copy-section` |
|  | Create | `POST /admin/courses/{courseId}/sections` |
|  | Delete | `DELETE /admin/courses/{courseId}/sections/{sectionId}` |
|  | Get | `GET /admin/courses/{courseId}/sections/{sectionId}` |
|  | Get Many | `GET /admin/courses/{courseId}/sections` |
|  | Reorder | `PATCH /admin/courses/{courseId}/sections/indexes` |
|  | Reorder Lessons | `PATCH /admin/courses/{courseId}/sections/{sectionId}/indexes` |
|  | Replace | `PUT /admin/courses/{courseId}/sections/{sectionId}` |
|  | Update | `PATCH /admin/courses/{courseId}/sections/{sectionId}` |
| Course Student | Add | `POST /admin/courses/{courseId}/students` |
|  | Get Many | `GET /admin/courses/{courseId}/students` |
|  | Get Non-Students | `GET /admin/courses/{courseId}/users/search` |
|  | Remove | `DELETE /admin/courses/{courseId}/students/{userId}` |
|  | Reset Progress | `DELETE /admin/courses/{courseId}/students/{userId}/progress` |
|  | Schedule | `POST /admin/courses/{courseId}/students/schedule` |
| Insight | Export Card | `GET /insights/cards/{card}/export` |
|  | Get Card | `GET /insights/cards/{card}` |
|  | Get Page | `GET /insights/pages/{page}` |
|  | Get Pages | `GET /insights/pages` |
| Media | Get Player | `GET /fluent-player/video-content/{mediaId}` |
|  | Render Player | `POST /fluent-player/video-content/{mediaId}` |
|  | Update Audio | `POST /fluent-player/audio-media/{mediaId}` |
|  | Upload | `POST /fluent-player/video-upload` |
| Member | Change Password | `POST /profile/{username}/change-password` |
|  | Deactivate | `PUT /profile/{username}` |
|  | Get | `GET /profile/{username}` |
|  | Get Comments | `GET /profile/{username}/comments` |
|  | Get Content Summary | `GET /members/{userId}/content-summary` |
|  | Get Courses | `GET /profile/{username}/courses` |
|  | Get Many | `GET /members` |
|  | Get Memberships | `GET /profile/{username}/memberships` |
|  | Get Notification Preferences | `GET /profile/{username}/notification-preferences` |
|  | Get Spaces | `GET /profile/{username}/spaces` |
|  | Purge Content | `POST /members/{userId}/purge-content` |
|  | Resend Email Confirmation | `POST /profile/{username}/reconfirm-email` |
|  | Save Moderation Note | `POST /members/{userId}/moderation-note` |
|  | Update | `PATCH /members/{userId}` |
|  | Update Images | `PUT /profile/{username}` |
|  | Update Moderation | `POST /members/{userId}/quick-actions` |
|  | Update Notification Preferences | `POST /profile/{username}/notification-preferences` |
|  | Update Profile | `POST /profile/{username}` |
| Migration | Get BuddyPress Config | `GET /migrations/buddypress/config` |
|  | Get BuddyPress Status | `GET /migrations/buddypress/status` |
|  | Get LearnDash Courses | `GET /migrations/learndash/courses` |
|  | Get Many | `GET /migrations` |
|  | Migrate LearnDash Course | `POST /migrations/learndash/courses/{learndashCourseId}/structure` |
|  | Migrate LearnDash Students | `POST /migrations/learndash/courses/{learndashCourseId}/students` |
|  | Start BuddyPress Migration | `POST /migrations/buddypress/start` |
| Notification | Get Many | `GET /notifications` |
|  | Get Unread | `GET /notifications/unread` |
|  | Mark All as Read | `POST /notifications/mark-all-read` |
|  | Mark Post Notifications as Read | `POST /notifications/mark-read/{postId}/by-feed-id` |
|  | Mark Thread as Read | `POST /notifications/mark-read/{notificationId}` |
|  | Mark as Read | `POST /notifications/mark-read/{notificationId}/single` |
| Post | Add Reaction | `POST /feeds/{postId}/react` |
|  | Add or Remove Reaction | `POST /feeds/{postId}/reactions/toggle` |
|  | Create | `POST /feeds` |
|  | Delete | `DELETE /feeds/{postId}` |
|  | Get | `GET /feeds/{postId}/by-id` |
|  | Get Bookmarks | `GET /feeds/bookmarks` |
|  | Get Changes | `GET /feeds/ticker-updates` |
|  | Get Link Preview | `GET /feeds/oembed` |
|  | Get Live Updates | `GET /feeds/ticker` |
|  | Get Many | `GET /feeds` |
|  | Get Many by ID | `POST /feeds/batch` |
|  | Get Poll Voters | `GET /feeds/{postId}/apps/survey-voters/{optionSlug}` |
|  | Get Reactions | `GET /feeds/{postId}/reactions` |
|  | Get by Slug | `GET /feeds/{postSlug}/by-slug` |
|  | Remove Link Preview | `DELETE /feeds/{postId}/media-preview` |
|  | Remove Reaction | `POST /feeds/{postId}/react` |
|  | Render Markdown | `POST /feeds/markdown-preview` |
|  | Update | `POST /feeds/{postId}` |
|  | Update Settings | `PATCH /feeds/{postId}` |
|  | Upload Image | `POST /feeds/media-upload` |
|  | Vote in Poll | `POST /feeds/{postId}/apps/survey-vote` |
| Setting | Change Portal Slug | `POST /admin/on-boardings/change-slug` |
|  | Enable MCP Hub | `POST /settings/mcp/enable-hub` |
|  | Get Auth | `GET /admin/auth-settings` |
|  | Get CRM Tagging | `GET /settings/crm-tagging-config` |
|  | Get Colors | `GET /settings/color-config` |
|  | Get Customization | `GET /settings/customization-settings` |
|  | Get Email | `GET /admin/email-settings` |
|  | Get Features | `GET /settings/features` |
|  | Get FluentEvent | `GET /settings/fluent-event-settings` |
|  | Get FluentPlayer | `GET /settings/fluent-player-settings` |
|  | Get General | `GET /admin/general` |
|  | Get Getting Started | `GET /settings/getting-started` |
|  | Get MCP | `GET /settings/mcp` |
|  | Get Menu | `GET /settings/menu-settings` |
|  | Get Onboarding | `GET /admin/on-boardings` |
|  | Get Order | `GET /settings/reorder` |
|  | Get Privacy | `GET /settings/privacy-settings` |
|  | Get Profile Link Providers | `GET /admin/profile-link-providers` |
|  | Get Push Notifications | `GET /admin/push-settings` |
|  | Get Welcome Banner | `GET /admin/welcome-banner` |
|  | Install Add-On | `POST /settings/install_plugin` |
|  | Install MCP Adapter | `POST /settings/mcp/install-adapter` |
|  | Remove Site Icon | `DELETE /admin/site-icon` |
|  | Update Customization | `POST /settings/customization-settings` |
|  | Update Email | `POST /admin/email-settings` |
|  | Update Features | `POST /settings/features` |
|  | Update FluentEvent | `POST /settings/fluent-event-settings` |
|  | Update FluentPlayer | `POST /settings/fluent-player-settings` |
|  | Update General | `POST /admin/general` |
|  | Update Getting Started | `POST /settings/getting-started` |
|  | Update MCP | `POST /settings/mcp` |
|  | Update Menu | `POST /settings/menu-settings` |
|  | Update Onboarding | `POST /admin/on-boardings` |
|  | Update Order | `POST /settings/reorder` |
|  | Update Privacy | `POST /settings/privacy-settings` |
|  | Update Profile Link Providers | `POST /admin/profile-link-providers` |
|  | Update Push Notifications | `POST /admin/push-settings` |
|  | Update Welcome Banner | `POST /admin/welcome-banner` |
|  | Upload Site Icon | `POST /admin/site-icon` |
| Space | Add Paywall | `POST /cart/spaces/{spaceId}/paywalls` |
|  | Create | `POST /spaces` |
|  | Create Paywall Product | `POST /cart/products/create` |
|  | Delete | `DELETE /spaces/{spaceSlug}` |
|  | Delete by ID | `DELETE /spaces/{spaceId}/by-id` |
|  | Discover | `GET /spaces/discover` |
|  | Get | `GET /spaces/{spaceSlug}/by-slug` |
|  | Get Email Preferences | `GET /spaces/{spaceSlug}/email-pref` |
|  | Get Joined | `GET /spaces` |
|  | Get Lock Screen | `GET /spaces/{spaceSlug}/lockscreens` |
|  | Get Many | `GET /spaces/all-spaces` |
|  | Get Many With Courses | `GET /admin/all_space_courses` |
|  | Get Menu | `GET /spaces/{spaceSlug}/primary-menu` |
|  | Get Meta Settings | `GET /spaces/{spaceSlug}/meta-settings` |
|  | Get Paywalls | `GET /cart/spaces/{spaceId}/paywalls` |
|  | Join | `POST /spaces/{spaceSlug}/join` |
|  | Leave | `POST /spaces/{spaceSlug}/leave` |
|  | Mark as Seen | `POST /spaces/{spaceSlug}/mark-seen` |
|  | Remove Paywall | `DELETE /cart/spaces/{spaceId}/paywalls` |
|  | Search Paywall Products | `GET /cart/products/search` |
|  | Update | `PUT /spaces/{spaceSlug}/by-slug` |
|  | Update Email Preferences | `POST /spaces/{spaceSlug}/email-pref` |
|  | Update Links | `POST /spaces/{spaceSlug}/links` |
|  | Update Menu | `POST /spaces/{spaceSlug}/primary-menu` |
|  | Update by ID | `PUT /spaces/{spaceId}/by-id` |
| Space Group | Create | `POST /spaces/space_groups` |
|  | Delete | `DELETE /spaces/space_groups/{groupId}` |
|  | Get Many | `GET /spaces/space_groups` |
|  | Move Space | `PATCH /spaces/space_groups/move-space` |
|  | Reorder | `PATCH /spaces/space_groups/re-index` |
|  | Reorder Spaces | `PATCH /spaces/space_groups/re-index-spaces` |
|  | Update | `PUT /spaces/space_groups/{groupId}` |
| Space Member | Add | `POST /spaces/{spaceSlug}/members` |
|  | Get Many | `GET /spaces/{spaceSlug}/members` |
|  | Get Non-Members | `GET /spaces/users/search` |
|  | Remove | `POST /spaces/{spaceSlug}/members/remove` |

Later: the Pro modules (invitations, moderation, scheduled posts, documents, leaderboard, course reviews, bulk member import, cloud storage).

## 7. Prior art

No n8n node, Zapier app or Make app for FluentCommunity was found (API pack, 2026-11-30). FluentCommunity integrates with FluentCRM inside WordPress.

## 8. Vault notes vs current vendor docs

The vault has no FluentCommunity developer notes yet. The API pack's README (2026-11-30) matches the docs commit used here.

## 9. Open items / UNVERIFIED (to settle on a live install)

1. ~~Whether a WordPress administrator with no community profile passes `PortalPolicy`.~~ Live, 2026-12-03 (nodes-lab, free 2.16.0): yes. `GET /feeds/bookmarks` answered 200 while `GET /profile/{login}` was 404; adding the user to a space created the profile.
2. ~~Whether Update Post without `title` clears an existing title.~~ Settled from source and confirmed live on 2026-12-03: the title became `''` (see §5.6).
3. ~~The error body for a Pro route on a free site.~~ Live, 2026-12-03: `GET /admin/topics` → 404 `{ code: 'rest_no_route', message: 'No route was found matching the URL and request method.' }`.
4. Whether `GET /members` with `status` works for a community admin who is not a WordPress administrator.
5. A cheap way to poll new comments: `GET /activities`, `GET /feeds/ticker` with `since`, or per-post comment lists.
