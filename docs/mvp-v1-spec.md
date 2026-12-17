# ATP Rhizome — MVP v1 Specification


## Current Group MVP Scope (authoritative)

This section defines the agreed first release for a small, invite-based reading group of friends. It narrows the broader product direction described elsewhere in this document. If a later section describes accounts, OAuth, repository provisioning, server-side editing, or member dashboards, treat that material as a deferred future direction—not part of this Group MVP.

### Product boundary

- Each participant owns and maintains their own public GitHub repository. ATP Rhizome does not create, host, edit, or become the canonical storage for participant Notes.
- A participant adds a repository by pasting its public GitHub URL into the shared ATP Rhizome website.
- ATP Rhizome reads the declared or selected Markdown Note files, combines Notes from the submitted repositories, resolves cross-repository links, and displays one shared graph.
- Selecting a Node opens the original Note on GitHub. Editing and deleting Notes happen in the participant's own repository.
- Public repositories only. The interface must clearly warn that all committed files in a public repository are publicly accessible, including files marked `draft`.

### Minimal technical approach

- Prefer a static frontend that reads public repository data directly from GitHub's public API/raw-content endpoints. No participant GitHub token is required for public repositories.
- Parse, validate, aggregate, and render the submitted repositories in the browser for the first group MVP. Reuse the existing core parser, validator, graph builder/view model, and 3D Viewer where practical.
- Do not introduce a central database for Note bodies or relationships. The graph is derived data and can be rebuilt from the current repository list.
- The repository list must be shareable among group members so they can explore the same collection. For the no-backend MVP, use an explicit export/import or share-link mechanism; browser-local storage may remember each member's own list but must not be mistaken for a group-wide shared store.
- Use `.atp-rhizome.yml` when present to identify Note directories. If it is absent, let the participant select the Note directories in the UI for that session; do not write a manifest or modify the repository automatically.

### Explicitly out of scope for the Group MVP

- Accounts, sign-in, OAuth, GitHub App installation, and access-token handling.
- Backend API, server-side sessions, durable session storage, and deployment of the existing authentication service.
- Creating repositories from a template or changing repository topics.
- Writing manifests, moving files, or modifying any participant repository.
- Creating, editing, or deleting Notes through ATP Rhizome.
- My Nodes, personal dashboards, notifications, and real-time collaboration.
- Private repositories and private content.

### Group MVP acceptance criteria

- A participant can paste a public GitHub repository URL without signing in.
- The website can discover or let the participant select the Note directories without changing the repository.
- Notes from multiple submitted repositories appear in one graph.
- Links between Notes resolve across repository boundaries when both Notes are present.
- A Node can be opened at its original GitHub source.
- Refreshing rebuilds the graph from the current submitted repository list; removed repositories and deleted Notes do not remain as stale Nodes after a successful rebuild.
- The group can exchange the repository list and reproduce the same graph without relying on a central account or database.
- GitHub API rate limits, inaccessible repositories, invalid manifests, and invalid Notes are reported clearly without silently corrupting the graph.



## Purpose

This document defines the first shared data and participation contract for ATP Rhizome. It is a design specification; items described here are not necessarily implemented yet.

The governing principle is: **participants own their Notes and repositories; ATP Rhizome connects the Notes without becoming their canonical storage.**

## Data ownership and cardinality

- One GitHub user may participate with multiple repositories.
- One participating repository may contain multiple Notes.
- Each Note is an independent Node in the public graph.
- Notes may link to Notes in the same repository or in other repositories.
- GitHub repositories and Markdown files are the canonical source of truth.
- The generated graph is derived data and must be reproducible from the participating repositories.
- No central database is used as the canonical store for Note bodies or Note relationships.

Backend session and authorization state is operational data, not Note content. It may require secure persistent storage for production, but it must not become a second canonical Note database.

## Note format

Each Note is a Markdown file with YAML frontmatter followed by a free-form Markdown body.

### Required and optional fields

| Field | Requirement | Meaning |
|---|---|---|
| `id` | Required | Stable UUID identifying this Note |
| `title` | Required | Note title |
| `author` | Required | GitHub username of the author |
| `type` | Required | One of the supported Note types |
| `date` | Required | Creation date in `YYYY-MM-DD` format |
| `plateau` | Optional; multiple values allowed | Related plateau or section |
| `pages` | Optional; flexible values | Referenced page labels or ranges |
| `links` | Optional; list | Links to other Notes |
| `status` | Optional | Publication state; default behavior must be defined by the parser |

Supported `type` values:

- `interpretation` — interpretation
- `question` — question or uncertainty
- `argument` — argument or disagreement
- `connection` — conceptual connection
- `quotation` — quotation

The type is descriptive metadata, not a restriction on the author's writing style. The body remains free-form Markdown.

### Example

```markdown
---
id: "550e8400-e29b-41d4-a716-446655440000"
title: "Thinking through the Rhizome"
author: "octocat"
plateau:
  - "Rhizome"
pages:
  - "21-25"
  - "38"
type: "interpretation"
date: "2026-12-17"
links:
  - "https://github.com/example/another-repo/blob/main/reading-notes/connection.md"
---

The author's note goes here. The body may contain headings, lists,
citations, questions, and other ordinary Markdown.
```

## Identity and update behavior

- `id` is a UUID created once when the Note is first created. Editing or moving a Note must preserve the ID.
- Deleting a Note and later creating a new Note is a new identity and requires a new UUID.
- `author` is attribution metadata, not the primary identity. The authenticated GitHub account and repository ownership must be verified by the backend for write operations.
- Repository owner, repository name, and file path are source-location metadata derived from GitHub; they are not the Note's permanent ID.
- The canonical source reference is the repository plus file path, used to locate and open the current file. A path change updates the source reference but does not change the Note UUID.
- `date` records the creation date and should not change on ordinary edits.
- `updatedAt` is derived from GitHub file/commit history during aggregation rather than trusted as user-authored frontmatter. This avoids stale or manually fabricated update timestamps.

The graph should expose both the stable Note UUID and the current source reference. If an ID is missing or duplicated, the aggregator must report the invalid Note and must not silently merge two Notes.

## Repository participation and flexible Note directories

A participant may add one or more repositories they own. A repository must be public for inclusion in the public graph and must explicitly opt in using the `atp-rhizome` GitHub topic.

Participants may use an existing repository and keep its current directory structure. The initial participation contract uses a repository-level manifest named `.atp-rhizome.yml` to declare which directories contain Notes.

Example:

```yaml
version: 1
note_paths:
  - reading-notes/
  - philosophy/deleuze/
```

The aggregator scans Markdown files only within the declared `note_paths`. The template repository may use `notes/` as its default directory, but this is a convention rather than a requirement for every participant.

The Aggregator now parses this manifest and scans only Markdown files inside the declared directories. The supported manifest subset requires `version: 1` and a non-empty block-list `note_paths`. Missing or invalid manifests cause that repository to be skipped with a build-log warning; the Aggregator does not silently fall back to `notes/`.

Joining an existing repository should be a deliberate opt-in flow:
1. The member selects a repository they own.
2. The member selects or confirms the Note directories.
3. ATP Rhizome validates the manifest and samples/parses the selected Markdown files.
4. The member reviews validation results.
5. Only after explicit confirmation does the service add the discovery topic and/or write the manifest, with clear disclosure of each repository change.

The service must not silently reorganize files, rewrite Notes, or add a topic without the participant's confirmation. Repositories with invalid Notes should receive actionable validation feedback. The system should define whether invalid individual files are skipped or block onboarding; the initial safe default is to report and skip invalid files without breaking the entire graph build.

## Create, edit, and delete

Participants may manage Notes in either of two ways:

- Directly in GitHub, using the repository's normal file editing workflow.
- Through the ATP Rhizome web interface, which commits changes to the participant's own repository through the backend and GitHub API.

Both paths must produce the same Markdown/frontmatter contract. The backend must verify the authenticated user's access to the target repository and must never trust a client-supplied owner, repository, or path without authorization checks.

Creating a Note adds a new Node after the next successful aggregation. Editing a Note updates the existing Node, preserving its UUID. Deleting a Note removes it from the generated graph after the next successful aggregation. Removing a repository's opt-in topic or removing its participation configuration excludes its Notes from subsequent graph builds. Deleting a repository removes all of its Notes from subsequent graph builds.

Graph removal is not instantaneous: it occurs when the aggregator successfully rebuilds the graph. The system should expose the graph generation time so users can understand this delay. The aggregator must replace the generated graph from the current discovery result rather than append forever, so deleted or opted-out content does not remain as stale Nodes.

## Member discovery and My Nodes

A member must be able to find their own Notes without searching the entire public graph. The member workspace should support:
- Listing Notes across all participating repositories owned by the signed-in member.
- Searching by title.
- Filtering by type and plateau.
- Sorting by creation date and last-updated time.
- Opening the source Note and, when authorized, editing it.

Ownership is determined from verified repository ownership and authenticated GitHub identity, not from the frontmatter `author` field alone. The UI should show the repository and current file path for each Note so members can distinguish Notes across repositories.

## Graph contract

Each graph Node should include at least:
- stable `id` (UUID)
- `title`, `author`, `type`, `date`
- `plateau` and `pages` when present
- `updatedAt` derived from GitHub history when available
- repository identity and current file path/source URL
- a public URL and raw-content URL for reading the Note

Each Edge represents a Note link. Resolved links point to a discovered Node ID. Unresolved links retain their original URL and target label where available. The graph contains metadata and link structure only, not full Note bodies.

## Public-content and safety boundary

The initial public graph includes only public repositories and public Markdown files. A `draft` status may exclude a Note from the graph, but it does not make a committed file in a public repository private. The interface must warn users before publishing or saving content to a public repository. Users must not place secrets, personal/confidential information, or material they do not have rights to publish in participating public repositories.

## MVP implementation sequence

1. Finalize and test the frontmatter parser and validation rules.
2. Implement stable UUID handling and duplicate/missing ID reporting.
3. Implement repository manifest parsing and configurable Note directory discovery.
4. Extend aggregation to support multiple repositories per member and multiple Notes per repository.
5. Rebuild the graph from current discovery results so deleted/opted-out Notes disappear.
6. Add member-owned Note listing across participating repositories.
7. Implement web-based create/edit/delete using GitHub API with ownership checks.
8. Update the Thai paper and English architecture documentation alongside each completed implementation step.

## Explicit non-goals for this version

- A central canonical database for Notes.
- Private repositories or private drafts in the public graph.
- Real-time collaborative editing.
- Automatic semantic interpretation or forced categorization of Note bodies.
- Automatic rewriting or reorganizing of existing repositories during onboarding.


## Validation rules

The current core validator enforces the following rules before a non-draft Note is included in the public graph:

- `id` must be a syntactically valid UUID.
- `title` and `author` must be non-empty strings.
- `type` must be one of the five supported Note types.
- `date` must be a real calendar date in `YYYY-MM-DD` format.
- When present, `plateau`, `pages`, and `links` must each be arrays containing only non-empty strings.
- UUIDs must be unique across the discovered valid Note collection. UUID comparison is case-insensitive.

The graph builder reports malformed frontmatter, invalid metadata, and duplicate UUIDs to the build log, then skips the affected Note rather than aborting the entire graph generation. For duplicate UUIDs, the first valid occurrence is retained and later occurrences are skipped.

This validation is implemented in `packages/core/validate-note.js` and integrated into `scripts/build-graph.js`. The public graph uses the validated frontmatter UUID as `nodes[].id`. The mutable source location is stored separately as `nodes[].source` with owner, repository, branch, and path. Markdown links are resolved by source location, then represented as UUID-based Edge endpoints. The graph schema version is 2.


## Stable UUID graph identity

The public graph contract uses schema version 2:

- `nodes[].id` is the stable UUID from Note frontmatter.
- `nodes[].source` stores the current `owner`, `repository`, `branch`, and `path`.
- `nodes[].repository`, `noteUrl`, and `rawUrl` provide repository identity and navigation to the source file.
- `edges[].source` is the source Note UUID.
- `edges[].target` is the target Note UUID when the target source URL matches a discovered Note; otherwise it is `null` and the original `targetUrl` is retained.

The Aggregator resolves Markdown GitHub links using the target repository/path source reference, then stores UUIDs in graph edges. Moving a file while preserving its frontmatter UUID changes only the source reference, not the Node identity. The Graph View Model passes the source reference and navigation URLs through to the Viewer.


## Repository manifest implementation

The Hub Aggregator reads `.atp-rhizome.yml` from the repository root before retrieving Note files. The MVP parser supports the documented `version: 1` and block-list `note_paths` structure; it is intentionally not a general-purpose YAML parser.

Each path must be repository-relative and must not contain absolute paths, backslashes, empty segments, `.`, `..`, or a `.git` segment. Duplicate and nested/overlapping paths are rejected to prevent ambiguous or duplicate scanning. Only Markdown files whose paths are beneath a declared directory are retrieved; directory matching uses a slash boundary, so `notes-extra/` does not match `notes/`.

A repository with a missing or invalid manifest is skipped and reported in the workflow log. There is no implicit fixed-`notes/` fallback. The official template declares `notes/` in its root manifest. Invalid individual Note files continue to be reported and skipped by the graph builder without stopping the full graph build.


## Existing repository onboarding implementation

The Dashboard provides an explicit onboarding flow for an existing public repository owned by the signed-in GitHub user:

1. The participant enters the repository name. The backend verifies the repository through the authenticated GitHub API and confirms that it is public and owned by the signed-in account.
2. The backend checks that a root `.atp-rhizome.yml` does not already exist, then inspects the repository tree and returns directories containing Markdown files.
3. The participant selects the Note directories. The UI displays the Markdown file count for each candidate directory.
4. The participant reviews the selected paths and checks a separate consent control before confirming.
5. The backend repeats repository ownership, visibility, manifest absence, and selected-directory checks. It rejects unsafe paths and overlapping selections.
6. After confirmation, the backend writes the manifest and adds the `atp-rhizome` topic while preserving existing repository topics. It does not move or rewrite existing Note files.

The inspection endpoint is read-only. The confirmation endpoint requires a same-origin request and an explicit `confirm: true` value. If writing the manifest succeeds but topic configuration fails, the API reports the partial result instead of claiming onboarding completed.

The GitHub App user token must have the repository Contents write permission to create the manifest and Administration write permission to configure repository topics. These permissions must be configured and approved in the GitHub App; the flow must not silently broaden access through an unrelated OAuth scope. The current implementation is covered by mocked API tests. Live GitHub App permission behavior and browser deployment still require verification.
