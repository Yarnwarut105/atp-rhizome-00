# ATP Rhizome — Software Architecture

## Product direction

ATP Rhizome is a GitHub-native, decentralized reading network. Each participant owns a public GitHub repository containing Markdown Notes. Participants create links to their own Notes and use ordinary Markdown hyperlinks to connect to Notes in other repositories.

The GitHub repository is the source of truth. The Hub does not store user accounts, note bodies, or a centralized database.

## MVP architecture

1. **Personal repositories** — each participant creates a repository from the ATP Rhizome template and stores published Notes under `notes/`.
2. **Markdown** — each Note is a Markdown file with YAML-style frontmatter. A Note may use `status: draft`; draft Notes are excluded from the public graph.
3. **Direct links** — cross-repository links are ordinary Markdown links to GitHub `blob` URLs. Automatic title lookup is out of scope; direct URL targets are matched against discovered Note IDs.
4. **Discovery** — participating public repositories add the GitHub topic `atp-rhizome`.
5. **Hub Aggregator** — GitHub Actions discovers repositories by topic, reads Markdown files under `notes/`, extracts metadata and direct Note links, and generates `apps/viewer/graph-data.json`.
6. **Static Viewer** — GitHub Pages serves the Viewer and graph JSON. Note bodies are fetched from raw GitHub URLs only after a visitor selects a node.

## Public graph data contract

The generated graph contains:

- `schemaVersion`
- `generatedAt`
- `nodes[]`: stable repository/path ID, selected metadata, repository URL, GitHub Note URL, and raw Markdown URL
- `edges[]`: source ID, resolved target ID (or null), target label, target URL, and resolution status

The graph must not contain Markdown bodies or full Note text. The Viewer loads Note content on demand after node selection. The current prototype places nodes on a deterministic 3D sphere; force-directed layout and advanced graph physics are deferred.

A stable Note ID uses the form `owner/repository:path/to/note.md`. Repository and owner matching is case-insensitive; file paths remain case-sensitive.

## Repository participation

A participating repository must be public, have the `atp-rhizome` GitHub topic, store published Notes under `notes/`, and use `.md` or `.markdown` extensions.

The initial MVP discovers up to 1,000 repositories through GitHub repository search. A truncated or inaccessible repository tree fails the build rather than silently publishing an incomplete graph.

## Link behavior

The MVP recognizes Markdown hyperlinks in the form:

`[label](https://github.com/owner/repository/blob/branch/notes/file.md)`

Raw GitHub Note URLs are also recognized. A link becomes a resolved graph edge when its target Note is present in the discovered repository set. Otherwise, it remains an unresolved edge with its original URL.

Wikilinks, relative links, automatic title matching, and links to arbitrary non-GitHub services are not part of the cross-repository MVP contract. Branch names containing slashes are not supported by the initial URL parser; use a simple branch name such as `main`.

## Performance strategy

- Build the graph on GitHub Actions, not in each visitor's browser.
- Store only metadata and edges in graph JSON.
- Fetch Note bodies only after a node is selected.
- Retrieve Markdown files in small concurrent batches.
- Cache the static graph through GitHub Pages/CDN.
- Limit discovery to repositories explicitly participating through the topic.

## Copyright and content boundary

The Hub publishes metadata and link structure, not Note bodies. Participants are responsible for ensuring that their public Notes contain material they have the right to publish. The copyright guard and similarity detection modules remain research/protection components; similarity scores are not legal conclusions and do not replace human review.

## Components and status

| Component | MVP role | Status |
|---|---|---|
| `packages/core/parse.js` | Parse Note frontmatter and body | Existing |
| `packages/core/graph-builder.js` | Legacy same-repository Wikilink graph | Retained; not used by Hub build |
| `scripts/build-graph.js` | Discover repositories and build metadata-only graph | Implemented; workflow verified with an empty discovery result |
| `.github/workflows/build-graph.yml` | Scheduled/manual graph generation | Implemented; workflow run succeeded |
| `apps/viewer/` | Static 3D graph and lazy Note loading | Adapted; browser verification pending |
| `apps/server/` | Previous OAuth/backend prototype | Deferred; not on MVP runtime path |

## Explicitly deferred

- Custom backend, OAuth sessions, GitHub App installation flow
- Database or centralized Note storage
- In-app repository creation
- Custom Note editor
- Automatic title/ID lookup across repositories
- Private repositories
- Advanced typed-edge physics and graph analytics
- Similarity-based automated copyright decisions

The first template onboarding flow uses GitHub's repository template feature. Enabling the repository's GitHub Template setting and creating a separate template repository are GitHub owner actions.

## Acceptance criteria

- A public repository with topic `atp-rhizome` and published Markdown files under `notes/` is discovered.
- Draft Notes are excluded.
- Graph nodes contain metadata and URLs, never Note bodies.
- Direct GitHub Markdown links produce resolved edges when the target Note is discovered.
- Unknown targets remain unresolved without breaking the build.
- The Viewer loads graph JSON, shows outgoing Markdown links, and fetches a Note body only after selection.
- Automated tests pass and the graph workflow completes successfully.


## Member onboarding with the GitHub template

The starter repository is `Yarnwarut105/atp-rhizome-template`, configured as a GitHub template repository. A participant joins the MVP manually:

1. Open the template repository and select **Use this template** to create a separate **public** repository under their own GitHub account.
2. In the new participant repository, add the GitHub topic `atp-rhizome` (Settings → General → Topics). The topic belongs on participant repositories, not on the template repository, so the Hub does not discover the template as a participant.
3. Write one Markdown file per Note inside `notes/`. Use the simple frontmatter fields `title`, `author`, `type`, and `status`.
4. Set `status: published` for Notes intended for the graph. A Note marked `status: draft` is excluded from the graph, but its committed file remains publicly accessible because the repository is public.
5. Connect to another participant's Note with a standard Markdown hyperlink to its GitHub `blob` URL.

This onboarding is GitHub-native; the Viewer does not create repositories or provide an in-app editor. Participants must not commit private drafts, credentials, personal or confidential information, or material they do not have permission to publish. A public repository makes committed files public regardless of whether a Note is excluded from the graph.
