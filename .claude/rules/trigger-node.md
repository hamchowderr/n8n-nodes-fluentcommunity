---
paths: ["nodes/FluentcommunityTrigger/**", "test/**/*trigger*"]
---
# Trigger node

- Polling only. FluentCommunity has no outgoing webhooks and no API to subscribe to events; FluentCommunity Pro's webhooks are incoming only (they create users and enrol them). Research §4.
- Each event is a list endpoint sorted newest first by `created_at`. The cursor in `this.getWorkflowStaticData('node')` is the newest `created_at` seen plus the IDs seen at that second, because `created_at` has one-second resolution. Never emit the same record twice.
- The first run after activation sets the cursor and emits nothing. Manual test runs (`this.getMode() === 'manual'`) return the newest record so the user sees the output shape, without moving the cursor.
- `created_at` is site time, not UTC. Compare the strings as FluentCommunity returns them; never convert them with the n8n instance's time zone.
- No `usableAsTool` on the trigger.
