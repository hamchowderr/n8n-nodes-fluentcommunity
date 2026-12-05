# Changelog

## 0.2.0 (2026-12-05)

- Space Group resource: Create, Delete, Get Many, Update, and Move Space (list a space or course under another group).
- Reactions: Post and Comment get Add Reaction, Remove Reaction and Get Reactions. Posts can also be bookmarked.
- Notification resource: Get Many (read or unread, mentions or following), Mark as Read, Mark All as Read.
- Course Section and Course Lesson resources: Create, Delete, Get, Get Many, Update. Updates change only the fields you set.
- Course Student: Reset Progress.

## 0.1.2 (2026-12-05)

- Node and credential icons now use the official FluentCommunity logo.

## 0.1.1 (2026-12-05)

- Releases publish through npm Trusted Publishing and staged publishing: each version waits for maintainer approval on npmjs.com. No code changes.

## 0.1.0 (2026-12-05)

- Follow the documented update routes, with no extra reads: Update Post requires the text (a title or topics left out are cleared), Update Course requires its five documented fields, Update Space returns the API's reply, and Update Member takes the WordPress user ID.
- AI agent ready: an `Output` option (Simplified, Raw, Selected Fields) replaces `Simplify`, and every record picker and field has a description an agent can use.
- FluentCommunity node: Space, Space Member, Member, Post, Comment, Course and Course Student resources.
- FluentCommunity Trigger: polling for new members, new posts and new space members.
- FluentCommunity API credential: application password, plain-permalink sites, method override.
