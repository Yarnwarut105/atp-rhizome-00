# ATP Rhizome — Software Architecture


## Current Group MVP Scope

This is the authoritative scope for the first release used by a small group of friends. It supersedes the wider account-based journey and backend-dependent features described in the future-direction sections below. Those features are deferred, not required for the Group MVP.

### Product boundary

Each participant keeps their own Notes in their own public GitHub repository. ATP Rhizome is a shared reading and visualization space: participants paste repository URLs, the app reads public Markdown Notes, combines them into one graph, resolves links across repositories, and links back to the original GitHub files. GitHub remains the source of truth. ATP Rhizome does not own or edit participant content.

### Minimal architecture

```text
Participant A public repository ─┐
Participant B public repository ─┼─> Repository Reader
Participant C public repository ─┘        |
                                          v
                              Parse + Validate + Aggregate
                                          |
                                          v
                                  Graph View Model
                                          |
                                          v
                                 3D Graph + Note Reader
```

- Deliver the first version as a static frontend where practical.
- Read public repository data directly from GitHub's public API/raw-content endpoints; do not require participant sign-in or personal access tokens.
- Reuse the existing core parser, validator, graph builder, graph view model, and 3D Viewer.
- Read `.atp-rhizome.yml` when a repository has one. Otherwise allow the participant to select Note directories for the current session. Never write a manifest or alter repository contents.
- Keep the submitted repository collection shareable. With no backend, provide an explicit export/import or share-link mechanism; browser-local storage is only a convenience for one browser and is not a group-wide shared database.
- Rebuild the derived graph from the current repository collection. Do not treat the generated graph as canonical Note storage.
- Show clear feedback for GitHub API rate limits, missing repositories, invalid manifests, invalid Notes, and unresolved links.

### Deferred infrastructure and product features

The existing `apps/server/` authentication and repository onboarding prototype, GitHub App setup, OAuth callbacks, session storage, repository creation, topic management, and web-based Note editing are not part of this release. Do not deploy or expand them just to demonstrate the Group MVP. They may be reconsidered after the group validates the reading and graph experience.

The current Group MVP supports public repositories only. A public repository exposes its committed files to anyone; `status: draft` only excludes a Note from the graph and does not make its file private. The UI must communicate this clearly.



## Product direction

ATP Rhizome is a user-first reading and note-making platform for people who want to read, write, and connect ideas about Deleuze. Users should not need to understand Git, Markdown, or GitHub to participate.

GitHub remains the source of truth for each participant's Notes. A participant may connect multiple repositories, and each repository may contain multiple Notes. ATP Rhizome provides a simple website for reading, exploring, and editing Notes. The website is the user experience; GitHub is the storage and version-history layer behind it.

Product principle: **The user owns the knowledge. ATP Rhizome connects the knowledge.**

## Target user journey

1. **Explore without an account** — visitors can browse the public graph and read published public Notes without signing in.
2. **Connect GitHub** — a participant signs in with their own GitHub account and authorizes the ATP Rhizome GitHub App.
3. **Create a personal space** — the website offers to create a public repository from the official ATP Rhizome template in the participant's own GitHub account. The participant confirms the repository name and public visibility before creation.
4. **Write on the website** — the participant creates, edits, and publishes Markdown Notes through a simple web editor. The backend commits each change to the participant's repository through the GitHub API.
5. **Connect ideas** — the editor lets the participant select another public Note or paste a Note URL; the saved Markdown contains a normal GitHub Note link.
6. **Join the public graph** — the service configures the `atp-rhizome` topic on the new repository after creation, then the Hub Aggregator discovers its published Notes.
7. **Keep ownership** — participants can open their repository on GitHub, keep editing there if they prefer, or revoke the app's access. The repository remains theirs.

The website must not require participants to manually create a repository, add a topic, or edit files through GitHub's interface.

## MVP architecture

### Public frontend

- Landing page explains the project and provides direct access to Explore.
- Explore and Note reading are public and do not require login.
- The 3D Viewer loads the metadata-only graph and fetches a Note body when a visitor selects a node.
- The authenticated workspace provides a list of the participant's Notes and a Markdown editor with title, status, and link insertion controls.
- The interface should explain that published Notes live in a public repository.

### Backend API

The backend is required for GitHub authentication, secure sessions, repository provisioning, and Note editing. It does not become the canonical storage for Note bodies.

- Handles the GitHub App user-authorization flow and callback.
- Stores session credentials server-side; never exposes access or refresh tokens to browser JavaScript.
- Creates a participant repository from `Yarnwarut105/atp-rhizome-template` after explicit confirmation.
- Configures the repository's `atp-rhizome` topic so participants do not need to visit GitHub settings.
- Inspects an existing public repository owned by the signed-in user, identifies directories containing Markdown files, and writes a root manifest only after the participant selects directories and explicitly confirms the changes.
- Reads and writes Note files through the GitHub Contents API.
- Refreshes expiring GitHub user access tokens and invalidates sessions on logout or revocation.
- Validates ownership and repository identity on every Note operation; a client must not be able to request writes to an arbitrary repository.

The current in-memory session Maps are suitable only for local development and tests. A deployed service needs a durable, protected session store and encrypted token storage, plus HTTPS, CSRF protection, rate limits, and secure cookie settings. The repository provisioning endpoint is implemented at `POST /api/repositories`; it validates the signed-in session and verified App installation, creates a public repository from the fixed official template, and attempts to add the discovery topic. Existing-repository onboarding is implemented through `POST /api/repositories/onboard/inspect` (read-only inspection) and `POST /api/repositories/onboard` (explicitly confirmed writes). Their GitHub API behavior is covered by mocked tests, but it has not been exercised against a configured live GitHub App.

### GitHub App authorization

Use a GitHub App with user authorization rather than a broad classic OAuth scope. The intended capabilities are:

- Repository creation: write — create a repository from the official template.
- Contents: write — create and update Note files in the participant's own repository.
- Metadata: read — inspect repository identity and default branch.
- Administration: write — required by GitHub's repository-topic API to add the `atp-rhizome` discovery topic.

The Administration permission is broader than the other requested capabilities. Keep it limited to the repository access granted to the app, explain why it is requested, and reassess whether topic-based discovery should later be replaced by a narrower registration mechanism. Users can revoke the GitHub App authorization at any time. Do not request access to unrelated repositories when the installation flow permits repository selection.

### Participant repositories and Note format

- A participant may join with multiple public repositories; each repository may contain multiple Notes.
- Participants may create a repository from the ATP Rhizome template or bring an existing repository they own.
- The template uses `notes/` by default. Existing repositories may declare one or more Note directories in a root-level `.atp-rhizome.yml` manifest.
- The root `.atp-rhizome.yml` manifest declares one or more Note directories. The Aggregator reads only Markdown files beneath those paths; repositories with a missing or invalid manifest are skipped with a warning rather than silently falling back to `notes/`.
- Each Note is a Markdown file with standardized frontmatter: stable UUID `id`, `title`, `author`, `type`, and creation `date`; optional `plateau[]`, flexible `pages[]`, `links[]`, and publication `status`. The Markdown body remains free-form.
- Supported Note types are `interpretation`, `question`, `argument`, `connection`, and `quotation`.
- Repository owner/name and file path are source-location metadata, not the permanent Note ID. Moving or editing a Note preserves its UUID; deleting and recreating it creates a new identity.
- `updatedAt` is derived from GitHub commit/file history during aggregation, rather than trusted as user-authored frontmatter.
- Cross-repository connections are stored as ordinary Markdown links to public GitHub Note URLs.
- The backend does not retain a second canonical copy of Note bodies.

**Public visibility warning:** the initial MVP creates public repositories. A Note marked `status: draft` is hidden from the graph, not private; its committed file is still publicly accessible on GitHub. The editor must communicate this before saving. Private repositories and genuinely private drafts are outside the initial MVP.

### Hub Aggregator

GitHub Actions discovers public repositories with the `atp-rhizome` topic, fetches each repository's root `.atp-rhizome.yml`, validates its declared `note_paths`, reads Markdown files only beneath those directories, extracts metadata and direct Note links, and generates `apps/viewer/graph-data.json`. Missing or invalid manifests exclude that repository from the current build and produce a warning.

The graph contains metadata and link structure only. It must not contain full Note bodies.

### Static Graph Viewer

GitHub Pages serves the public Viewer and graph JSON. The Viewer loads `graph-data.json` on open, groups Notes around plateau hubs, and uses a small deterministic force-directed layout computed once. Animated graph physics remain deferred. Selecting a node fetches the corresponding public Markdown file.

## Public graph data contract

The generated graph contains:

- `schemaVersion`
- `generatedAt`
- `nodes[]`: stable UUID ID, selected Note metadata, source reference (owner, repository, branch, and path), repository URL, GitHub Note URL, and raw Markdown URL
- `edges[]`: source ID, resolved target ID (or null), target label, target URL, and resolution status

A stable Note ID is the UUID stored in the Note frontmatter and is used directly as `nodes[].id`. The graph stores the current repository owner, repository name, branch, and file path separately in `nodes[].source`. Repository and owner matching is case-insensitive; file paths remain case-sensitive. The source reference may change when a repository is renamed or a file is moved, while the UUID-based Node ID remains stable.

## Link behavior

The MVP recognizes Markdown hyperlinks in the form:

`[label](https://github.com/owner/repository/blob/branch/notes/file.md)`

Raw GitHub Note URLs are also recognized. A link becomes a resolved graph edge when its target Note is present in the discovered repository set. Otherwise, it remains an unresolved edge with its original URL.

The editor should help users insert valid Note links, but saved content remains ordinary Markdown. Wikilinks, relative links, automatic title matching, and links to arbitrary non-GitHub services are not part of the initial cross-repository contract.

## Performance strategy

- Build the graph on GitHub Actions, not in each visitor's browser.
- Store only metadata and edges in graph JSON.
- Fetch Note bodies only after a node is selected.
- Retrieve Markdown files in small concurrent batches.
- Cache the static graph through GitHub Pages/CDN.
- Limit discovery to repositories explicitly participating through the topic.
- Keep GitHub App operations on the backend and handle rate limits and token expiry. The interim web editor (`apps/editor/`) is the exception: it calls GitHub from the browser with a participant's fine-grained token held in memory only.

## Copyright and content boundary

The Hub publishes metadata and link structure, not Note bodies. Participants are responsible for ensuring that their public Notes contain material they have the right to publish. The copyright guard and similarity detection modules remain research/protection components; similarity scores are not legal conclusions and do not replace human review.

## Components and status

| Component | MVP role | Status |
|---|---|---|
| `packages/core/parse.js` | Parse Note frontmatter and body | Existing |
| `packages/core/graph-builder.js` | Legacy same-repository Wikilink graph | Retained; not used by Hub build |
| `scripts/build-graph.js` | Discover repositories and build metadata-only graph | Implemented; workflow previously verified with an empty discovery result |
| `.github/workflows/build-graph.yml` | Scheduled/manual graph generation | Implemented |
| `apps/viewer/` | Public 3D graph and lazy Note loading | Prototype; browser verification pending |
| `apps/server/` | GitHub App authentication, session routes, repository discovery, and provisioning API | Partial prototype; in-memory sessions are not production-ready |
| `GET /api/repositories` | List the signed-in user's public repositories tagged `atp-rhizome` | Implemented with mocked GitHub API tests |
| `POST /api/repositories` | Create a public participant repository from the template and configure its discovery topic | Implemented with mocked GitHub API tests; live GitHub App permissions and deployment are not verified |
| `apps/dashboard/` | My Rhizome sign-in state, repository list, repository creation, and logout UI | Initial frontend prototype; same-origin deployment and live OAuth flow remain unverified |
| Topic setup | Add the discovery topic automatically | Implemented in the provisioning route; requires the GitHub App's Administration write permission |
| Web Note editor | Create and update Notes through the backend | Planned |
| Durable session storage | Persist sessions and protect expiring tokens | Required before deployment |

## Explicitly deferred

- Private repositories and genuinely private drafts
- Centralized canonical storage of Note bodies
- Real-time collaborative editing
- Advanced graph physics and graph analytics
- Automatic semantic title matching
- Similarity scores as automatic copyright judgments
- User-facing repository administration beyond the ATP Rhizome Note workflow

## Acceptance criteria

- Visitors can explore the public graph and read published Notes without signing in.
- A participant can authorize GitHub and create a personal repository from the template without manually using GitHub's repository-creation UI.
- The participant explicitly confirms the repository name and public visibility before creation.
- The service configures the discovery topic without requiring the participant to edit repository settings.
- An authenticated participant can see their participating repositories and create a new public repository through My Rhizome.
- An authenticated participant can create, edit, and publish a Note through the website.
- Note writes are committed to the participant's own repository; the backend does not become the canonical Note store.
- A participant cannot write to another user's repository by changing a client-supplied repository name or path.
- Draft Notes are excluded from the graph, with a clear warning that draft files in a public repository are still public.
- Graph nodes contain metadata and URLs, never Note bodies.
- Direct GitHub Markdown links produce resolved edges when the target Note is discovered.
- Unknown targets remain unresolved without breaking the build.
- Automated tests pass and the graph workflow completes successfully.


## My Rhizome dashboard

The initial dashboard is located at `apps/dashboard/`. It provides GitHub sign-in entry, authenticated user identity, a list of the user's public repositories tagged with `atp-rhizome`, repository creation from the official template, GitHub App installation entry, and logout.

The dashboard calls the same-origin API routes `/api/auth/me`, `/api/github/auth`, `/api/github/app`, `/api/repositories`, and `/api/auth/logout`. Successful OAuth and GitHub App installation callbacks return the browser to `/dashboard/index.html`.

This is an initial frontend/API integration prototype. The backend currently stores sessions in process memory, the GitHub App must be configured with correct callback URLs and permissions, and the dashboard must be deployed on the same origin as the API (or be configured with an explicit secure cross-origin API setup) before live use. The Note editor is not included yet.


## MVP v1 data and participation specification

The normative MVP v1 contract is documented in [`docs/mvp-v1-spec.md`](mvp-v1-spec.md). Key decisions:

- One GitHub user may participate with multiple repositories; each repository may contain multiple Notes.
- Existing public repositories may join without reorganizing their directory structure.
- A root-level `.atp-rhizome.yml` manifest declares one or more Note directories. The template's `notes/` directory is only the default convention.
- Every Note has a stable UUID. Repository identity and file path are source references, not the permanent Note ID.
- Standard metadata includes `title`, `author`, `type`, `date`, optional multi-value `plateau`, flexible `pages`, and `links`. The body is free-form Markdown.
- `updatedAt` is derived from GitHub history during aggregation.
- Members can create, edit, and delete Notes through GitHub directly or, when implemented, through the ATP Rhizome interface.
- Deleted Notes and removed repositories disappear from the graph after the next successful aggregation. The graph must be rebuilt from the current discovery state to avoid stale Nodes.
- My Nodes must list a member's Notes across all participating repositories, using verified repository ownership rather than trusting the frontmatter author field alone.

These are design requirements, not a claim that all corresponding features are implemented. In particular, configurable Note directories, existing-repository onboarding, UUID-aware graph generation, and the web Note editor remain implementation work.


## Note Parser implementation

The core Note Parser now supports the MVP frontmatter YAML subset: scalar values, quoted strings, block lists, and inline lists. This supports standardized metadata such as `title`, `author`, `type`, `date`, `plateau`, `pages`, and `links`, while leaving the Markdown body free-form.

The parser detects duplicate keys and malformed list syntax rather than silently discarding them, and handles both LF and CRLF line endings. This is intentionally an MVP YAML subset parser, not a complete YAML implementation.

Parser tests cover scalar metadata, block and inline lists, empty lists, quoted values containing colons, CRLF, duplicate keys, malformed lists, and body wikilinks. Test status will be recorded after GitHub Actions completes.


## Note metadata validation

`packages/core/validate-note.js` provides a pure validation layer for parsed Notes. `validateNote(parsedNote)` checks the required UUID, non-empty title and author, supported Note type, real calendar date in `YYYY-MM-DD` format, and optional `plateau`, `pages`, and `links` arrays of non-empty strings. Expected validation failures are returned as `{ valid, errors }`; malformed function input raises a `TypeError`.

Cross-Note identity is checked separately with `validateUniqueNoteIds(parsedNotes)`. It reports duplicate UUIDs and both the current and first-seen array positions. UUID comparison is case-insensitive. This separation matters because an individual Note can have a well-formed UUID while still colliding with another Note in the discovered collection.

The validator is currently a standalone core module with dedicated tests. It has not yet been wired into the Hub Aggregator's repository-discovery pipeline; integration and the policy for invalid files across multiple repositories remain subsequent implementation work.


## Aggregator validation behavior

The Hub graph builder now imports the core Note validator. During `buildPublicGraph`, each non-draft Markdown record is parsed and validated before it can become a graph node. Frontmatter parse errors and metadata validation errors are reported through the optional `onInvalid` callback, and only the affected Note is skipped; one malformed Note does not abort the full graph build.

After individual validation, the builder checks UUID uniqueness across the valid, non-draft collection. The first occurrence is retained and later duplicate records are skipped and reported. The workflow's `main` function writes these issues to the Actions log so repository owners can identify invalid files.

The public graph now uses the validated frontmatter UUID as `nodes[].id` and stores repository, branch, and path separately in `nodes[].source`. The Hub resolves Markdown links by matching their repository/path source reference to a discovered Node, then writes UUIDs into Edge `source` and `target`. The graph schema is version 2. Duplicate UUID Notes are skipped after the first valid occurrence; invalid Notes are reported through the build log.


## Stable UUID graph identity

The public graph contract has been migrated to schema version 2. Each Node's `id` is now the Note UUID from frontmatter. The mutable source location is represented separately as `source: { owner, repository, branch, path }`, while `repository`, `noteUrl`, and `rawUrl` remain available for navigation and lazy body retrieval.

Markdown links are still authored as ordinary GitHub file URLs. During graph generation, the Aggregator canonicalizes each URL into a repository/path source key and resolves that key against the discovered Node set. The resulting Edge uses UUID values for both `source` and resolved `target`; unresolved targets retain their original URL and a null target. Duplicate UUID Notes are excluded after the first valid occurrence, and links originating from excluded duplicate records are not emitted.

The Graph View Model now preserves each Node's source reference and navigation URLs for the Viewer. Moving a Note to another path while retaining its UUID therefore changes its source reference but not its graph identity.


## Manifest-driven Note discovery

`packages/core/parse-manifest.js` parses the MVP manifest subset: `version: 1` and a non-empty block list of `note_paths`. It rejects unsupported keys, duplicate entries, overlapping directories, absolute paths, traversal segments, backslashes, and `.git` paths. `isPathWithinNoteDirectories` uses a directory-boundary check rather than a raw string prefix.

`scripts/build-graph.js` retrieves the root manifest before scanning the repository tree. A missing manifest (HTTP 404) or invalid manifest is logged and causes that repository to be skipped; there is no implicit `notes/` fallback. The official template now includes a manifest declaring its default `notes/` directory. Dedicated tests cover parsing, multiple directories, CRLF, quoted paths, unsafe paths, overlap, and directory-boundary matching.


## Existing repository onboarding

The Dashboard includes a bring-your-own-repository flow. The participant enters the repository name; the backend verifies authenticated ownership and public visibility, checks for an existing root manifest, and inspects the repository tree to identify directories containing Markdown files. The UI shows each candidate directory and its Markdown file count so the participant can select the intended Note locations.

The inspection route is read-only. The participant must select at least one directory and check a separate consent control before the confirmation action becomes available. The confirmation route repeats the ownership, visibility, manifest, and directory checks; validates path safety and rejects overlapping selections; then creates `.atp-rhizome.yml` and adds the discovery topic. Existing topics are fetched and preserved when the ATP Rhizome topic is added. Existing Markdown files are not moved, rewritten, or deleted.

Routes:
- `POST /api/repositories/onboard/inspect` — authenticated, read-only repository inspection.
- `POST /api/repositories/onboard` — same-origin, explicit-confirmation write operation.

The GitHub App must grant Contents: write for manifest creation and Administration: write for repository-topic configuration. These are GitHub App permissions, not an additional broad OAuth scope. A failure after manifest creation but before topic configuration is reported as a partial result so the participant can finish the topic setup manually. Mocked route tests cover inspection, explicit confirmation, manifest content, preservation of existing topics, and missing confirmation. Live permission and browser testing remain outstanding.


## User-initiated Public Repository Import

The viewer will let a participant enter a GitHub public repository URL directly. The first implementation step adds a small input parser in `packages/core/parse-github-repository-input.js`. It accepts either an HTTPS GitHub repository URL or an `owner/repository` shorthand and returns the normalized owner and repository names.

The parser rejects non-GitHub hosts, repository subpaths, empty input, and `.git` clone URLs. It performs no network request and does not modify the source repository. Repository retrieval, import controls, and multi-repository graph composition are subsequent implementation steps.


## End-to-End Public Repository Import

The graph viewer now provides a repository URL input. On submission, the browser parses the GitHub repository URL and requests the repository metadata from the public GitHub REST API. The import is rejected when the repository is missing, inaccessible, private, or lacks a default branch.

For an accessible public repository, the importer reads its default branch tree recursively, rejects truncated trees, selects Markdown files, and retrieves their contents from `raw.githubusercontent.com` in small batches. No GitHub login, OAuth token, database, or write permission is used.

The browser-side graph builder creates one Node per Markdown file, using a repository-and-path identity so filenames from different repositories do not collide. It extracts absolute GitHub Markdown links to other Markdown files and resolves links whose target Notes are present in the imported repository. Links to Notes outside the imported repository remain unresolved and are shown as external links in the Note details panel.

The resulting graph is passed to the existing graph view model and rendered in Three.js. Selecting a Node displays its metadata, Markdown body, and outgoing links. Importing another repository replaces the currently displayed graph; imported repository selections are held only in the current page session.

Automated tests cover public repository import, private and inaccessible repository rejection, truncated trees, Markdown retrieval, and link resolution. GitHub Actions test workflow completed successfully for this implementation. Browser testing against a live repository remains necessary.


The Markdown link resolver supports both repository-relative destinations (for example, `./other-note.md` or `../ideas/other-note.md`) and absolute GitHub Blob or Raw URLs. Relative destinations are resolved against the source Note path. Links to Markdown Notes in another repository remain unresolved unless that repository is imported separately.
