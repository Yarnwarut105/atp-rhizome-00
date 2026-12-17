# ATP Rhizome — Software Architecture

## Product direction

ATP Rhizome is a user-first reading and note-making platform for people who want to read, write, and connect ideas about Deleuze. Users should not need to understand Git, Markdown, or GitHub to participate.

GitHub remains the source of truth for each participant's Notes. Every participant owns a personal GitHub repository, while ATP Rhizome provides a simple website for reading, exploring, and editing Notes. The website is the user experience; GitHub is the storage and version-history layer behind it.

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
- Reads and writes Note files through the GitHub Contents API.
- Refreshes expiring GitHub user access tokens and invalidates sessions on logout or revocation.
- Validates ownership and repository identity on every Note operation; a client must not be able to request writes to an arbitrary repository.

The current in-memory session Maps are suitable only for local development and tests. A deployed service needs a durable, protected session store and encrypted token storage, plus HTTPS, CSRF protection, rate limits, and secure cookie settings. The repository provisioning endpoint is implemented at `POST /api/repositories`; it validates the signed-in session and verified App installation, creates a public repository from the fixed official template, and attempts to add the discovery topic. Its GitHub API behavior is covered by mocked tests, but it has not been exercised against a configured live GitHub App.

### GitHub App authorization

Use a GitHub App with user authorization rather than a broad classic OAuth scope. The intended capabilities are:

- Repository creation: write — create a repository from the official template.
- Contents: write — create and update Note files in the participant's own repository.
- Metadata: read — inspect repository identity and default branch.
- Administration: write — required by GitHub's repository-topic API to add the `atp-rhizome` discovery topic.

The Administration permission is broader than the other requested capabilities. Keep it limited to the repository access granted to the app, explain why it is requested, and reassess whether topic-based discovery should later be replaced by a narrower registration mechanism. Users can revoke the GitHub App authorization at any time. Do not request access to unrelated repositories when the installation flow permits repository selection.

### Personal repository and Note format

- Each participant owns one public repository created from the ATP Rhizome template.
- Notes are Markdown files stored under `notes/`.
- Each Note uses simple frontmatter fields: `title`, `author`, `type`, and `status`.
- The repository is the source of truth. GitHub commit history provides a record of changes.
- Cross-repository connections are stored as ordinary Markdown links to public GitHub Note URLs.
- The backend does not retain a second canonical copy of Note bodies.

**Public visibility warning:** the initial MVP creates public repositories. A Note marked `status: draft` is hidden from the graph, not private; its committed file is still publicly accessible on GitHub. The editor must communicate this before saving. Private repositories and genuinely private drafts are outside the initial MVP.

### Hub Aggregator

GitHub Actions discovers public repositories with the `atp-rhizome` topic, reads Markdown files under `notes/`, extracts metadata and direct Note links, and generates `apps/viewer/graph-data.json`.

The graph contains metadata and link structure only. It must not contain full Note bodies.

### Static Graph Viewer

GitHub Pages serves the public Viewer and graph JSON. The Viewer uses the deterministic 3D sphere layout currently implemented. Force-directed layout and advanced graph physics remain deferred. Selecting a node fetches the corresponding public Markdown file.

## Public graph data contract

The generated graph contains:

- `schemaVersion`
- `generatedAt`
- `nodes[]`: stable repository/path ID, selected metadata, repository URL, GitHub Note URL, and raw Markdown URL
- `edges[]`: source ID, resolved target ID (or null), target label, target URL, and resolution status

A stable Note ID uses the form `owner/repository:path/to/note.md`. Repository and owner matching is case-insensitive; file paths remain case-sensitive.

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
- Keep GitHub API operations on the backend and handle rate limits and token expiry.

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
