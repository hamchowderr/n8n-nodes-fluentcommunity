---
paths: ["nodes/**", "credentials/**", "test/**", "docs/research/**"]
---
# FluentCommunity API facts

The facts every request has to respect. Full detail and sources: `docs/research/`. Add each newly verified quirk to the list below, with the date and how it was verified.

- Docs: https://github.com/WPManageNinja/fluent-community-developer-docs (`docs/restapi/`, one page and one OpenAPI file per route, source-verified). The free plugin source (wordpress.org, `fluent-community`) is the tiebreaker: routes in `app/Http/Routes/api.php`, course routes under `Modules/Course`.
- Auth: WordPress application password over HTTP Basic, against `{site}/wp-json/fluent-community/v2`. The username is the WP login, not the email. Plain-permalink sites need `?rest_route=`. Credential test: `GET /feeds/bookmarks` (needs a logged-in portal user, so a stripped Authorization header fails it).
- Authorization is FluentCommunity's own policies, not WordPress roles: `PortalPolicy` (portal access; non-GET needs a logged-in user), `SpacePolicy` (per-space roles), `AdminPolicy` (community admin, which is not the same as a WordPress administrator), `CourseAdminPolicy`. Most GET routes also answer guests, so a missing login shows up as missing data rather than a 401.
- Spaces are addressed by slug in most routes (`/spaces/{spaceSlug}/...`); a few by-ID twins exist. Members are addressed by username for profile routes and by WordPress user ID for member and space-member writes. The API calls posts "feeds"; the UI says "Post".
- Pagination: `page` + `per_page` in the query string, `per_page` capped at 100 by the `fluent_community/max_per_page` filter. Most lists are Laravel paginators wrapped in a resource key (`spaces.data`, `members.data`). `GET /feeds` has no real total: it returns `has_more` and an estimated `total`. Post comments are not paginated.
- Errors: WPFluent `sendError` turns any code under 400 into 422, so "not found" and business failures usually arrive as 422 (sometimes 404) with only `message`. Validation errors are 422 with a field → rule → message map. Some routes report a failure as HTTP 200 with only `message`.
- Verified quirks (add each one as it is found, with the date and how it was verified):
  - Create Space reads its fields from a nested `space` object; Update Space reads them from a nested `data` object and returns no space (source 2.16.0, 2026-12-02).
  - Create and Update Post require `message`; Update Comment requires `comment` (source 2.16.0, 2026-12-02).
  - Update Post without `title` clears the title (live on nodes-lab, free 2.16.0, 2026-12-03).
  - `GET /feeds/{id}/by-id?context=edit` returns `topic_ids` as `''` when a post has none (live, 2026-12-03).
  - The credential test is sound: `GET /feeds/bookmarks` is 200 with the app password and 401 `rest_forbidden` without it, and a WordPress admin with no community profile passes (live, 2026-12-03).
  - A Pro route on a free site is 404 `rest_no_route` (live, 2026-12-03).
  - Post responses carry the text only as HTML `message_rendered`; the Markdown `message` comes back only with `context=edit` (live, 2026-12-04).
  - Space member rows return `user_id` as a string (live, 2026-12-03).
  - Update Course (`PUT /admin/courses/{id}`) answers 422 unless title, description, privacy, status and course_type are all sent (live, 2026-12-03).
  - `GET /feeds?space=…` leaves the space's pinned post out of `feeds.data` unless `disable_sticky=yes` is sent (live, 2026-12-04).
  - Invitations need Pro in practice: the free plugin (2.16.0 and 2.17.0) never registers `InvitationModule`, so `GET /invitations` is 404 `rest_no_route` on the free lab, although the vendor docs mark the routes Core (live + source, 2026-12-05).
  - `GET /spaces/space_groups` is not paginated and nests each group's spaces; `?options_only=1` returns only `id` and `title`. Update Space Group reads `description` unconditionally, so leaving it out clears it. Delete refuses a group that still has spaces (source 2.17.0 + live, 2026-12-05).
  - `GET /feeds/{id}/reactions` and `GET /comments/{id}/reactions` list only likes (bookmarks are left out), at most 100, not paginated. A second like on a post is a 200 "You have already reacted" (source 2.17.0 + live, 2026-12-05).
  - Course sections and lessons: Create Lesson always makes a draft; the PATCH routes change only the fields sent, and publishing a lesson sets `scheduled_at` (live, 2026-12-05).
  - Images attach to a post through `media_images` items of `{url, provider: 'uploader'}`; an item without `provider` is silently dropped (`Helper::getMediaFromUrl`). Upload is multipart `file` on `POST /feeds/media-upload` and returns `media.url` with a `media_key` query (live, free 2.16.0, 2026-12-06).
  - `PATCH /feeds/{id}` with `status: unlisted` keeps the post listed on the free plugin: the status goes through the `fluent_community/feed/save_status` filter, which only Pro fills (source 2.17.0 + live, 2026-12-06).
  - Poll voting (`/apps/survey-vote`) takes `vote_indexes` as option slugs (`opt_1`…); a single-choice poll refuses two with 422 (live, 2026-12-06).
  - `GET /admin/on-boardings` answers `install_fluentcrm/smtp/cart: yes` and `subscribe_to_newsletter: yes` as form defaults; posting that object back to `POST /admin/on-boardings` installs and activates those plugins and posts the admin email to FluentCommunity's newsletter. Update Onboarding therefore takes explicit opt-in fields (live, 2026-12-06: FluentSMTP got installed on nodes-lab and was deactivated again).
  - Storage settings need Pro: the free `POST /admin/storage-settings` refuses ("Please activate pro") and the GET always answers the local driver. `POST /admin/profile-link-providers` only fires an action that the free plugin never handles (source 2.17.0, 2026-12-06).
  - `/migrations/*` routes exist only while BuddyPress/BuddyBoss or LearnDash is active (`MigrationModule::register`); otherwise even `GET /migrations` is 404 `rest_no_route`. The FluentPlayer routes answer `html: ''` without FluentPlayer (source 2.17.0 + live, 2026-12-06).
  - Records created together share a `created_at` second (two profiles at 00:05:53 on nodes-lab), so the trigger cursor must hold every ID at the newest second (live, 2026-12-04).

- No workarounds (Chowderr, 2026-12-04): follow each route as documented. No pre-reads to fill required fields, no read-backs to return a record the API doesn't return, no lookups to translate an ID the API takes directly. If the API misbehaves, verify it on the lab against the latest plugin version and its changelog, then report it to WPManageNinja.

- Pro operations: every operation that needs FluentCommunity Pro says so at the start of its description ("Requires FluentCommunity Pro."), and a 404 `rest_no_route` on a Pro route becomes "This operation needs FluentCommunity Pro".
