# n8n-nodes-fluentcommunity

This is an n8n community node. It lets you use [FluentCommunity](https://fluentcommunity.co/) in your n8n workflows.

FluentCommunity is a self-hosted community, forum and course plugin for WordPress. This node talks to its REST API on your own WordPress site.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)
[Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. The package name is `n8n-nodes-fluentcommunity`.

## Operations

**FluentCommunity node**

| Resource | Operations |
|---|---|
| Comment | Create (or reply), Delete, Get, Get Many, Update |
| Course | Create, Delete, Get, Get Many, Update |
| Course Student | Add, Get Many, Remove |
| Member | Get, Get Many, Update (approve, block or reactivate) |
| Post | Create, Delete, Get, Get Many, Update |
| Space | Create, Delete, Get, Get Many, Update |
| Space Member | Add (also approves a join request or changes a role), Get Many, Remove |

Spaces, members, posts, comments and courses can be picked from a searchable list or entered by slug, username or ID. Spaces and members can also be entered by their page address. Get, Get Many, Create and Update return a simplified record by default; turn off **Simplify** for the full record.

The node can be used as a tool by n8n AI agents.

**FluentCommunity Trigger** (polling)

- New Member
- New Post (in the whole community or one space)
- New Space Member

The trigger checks FluentCommunity on the schedule you set and starts the workflow once for each new record. The first check after you activate the workflow only records where to start, so older records don't start it.

Fields marked FluentCommunity Pro (post topics) need the Pro add-on on your site; everything else works on the free plugin.

## Credentials

You need a WordPress user with an active community profile, and an application password for that user. The node can do what that user can do in the community: use a community admin to manage spaces and members and to see every post, and a course admin for courses.

1. In WordPress, go to **Users > Profile > Application Passwords**, enter a name such as `n8n` and click **Add New Application Password**. Copy the password. WordPress offers application passwords only on sites served over HTTPS.
2. In n8n, create a **FluentCommunity API** credential:
   - **WordPress URL**: your site address, such as `https://example.com`. A pasted `/wp-json/...` or `/wp-admin/...` address is fine; it's trimmed.
   - **Username**: the WordPress login name (not the email).
   - **Application Password**: the password from step 1.
3. Click **Test**. n8n calls FluentCommunity's `feeds/bookmarks` endpoint, which only answers a signed-in user, so a test that passes means the login reached the site.

Advanced settings, for sites that need them:

- **URL Style**: choose **Plain Permalinks** if the site uses plain permalinks (`?p=123`). Requests then go to `/?rest_route=/fluent-community/v2/...`.
- **Send PUT, PATCH and DELETE as POST**: turn on if the host or a firewall blocks those methods. Requests are sent as POST with an `X-HTTP-Method-Override` header.

If the test fails with a 401 on Apache, the server may be dropping the `Authorization` header. Add this to `.htaccess`:

```
SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1
```

## Compatibility

- n8n 2.46.1 or later.
- Built against the FluentCommunity 2.16 REST API (`fluent-community/v2`). Post topics need FluentCommunity Pro.
- Tested with n8n-workflow 3.4.1.

## Usage

- **Posts** are written in Markdown. Mention a member with `@username`. A post goes into the space you choose, as the credential's user. FluentCommunity refuses the same text in the same space twice within a week.
- **Update Post** changes only what you set. FluentCommunity needs the post text on every update and clears the title and topics when they are left out, so the node reads the current values first and sends them for you.
- **Comments** always start from a post: choose the post, then the comment. Get Many returns every comment and reply on the post, oldest first.
- **Members and users.** The Member picker finds community profiles by username. Adding someone to a space or course uses the User picker, which takes a WordPress user ID, so you can add users who have no community profile yet.
- **Update Space** follows a changed slug and returns the space as saved.
- The node and trigger see what the credential's user can see. Posts in spaces the user hasn't joined, and posts by blocked members, are left out.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [FluentCommunity REST API](https://github.com/WPManageNinja/fluent-community-developer-docs/tree/main/docs/restapi)
- [WordPress application passwords](https://make.wordpress.org/core/2020/11/05/application-passwords-integration-guide/)

## Version history

See [CHANGELOG.md](CHANGELOG.md).
