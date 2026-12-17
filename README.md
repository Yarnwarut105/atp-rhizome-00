# ATP Rhizome

A GitHub-native, decentralized reading network built around Markdown Notes and direct links between public repositories.

## How the MVP works

1. Each participant keeps Notes in their own public GitHub repository under \`notes/\`.
2. Add the repository topic \`atp-rhizome\` to join discovery.
3. Write direct Markdown links to other public GitHub Notes.
4. GitHub Actions aggregates Note metadata and links into \`apps/viewer/graph-data.json\`.
5. GitHub Pages serves the static 3D Viewer. Note content is fetched only when a visitor selects a node.

The Hub does not store a central copy of Note bodies or require a custom backend/database.

## Note format

Start with the [Note template](docs/note-template.md). Set \`status: draft\` to keep a Note out of the public graph.

## Project documents

- [Software architecture](docs/architecture.md)
- [Thai architecture paper](docs/paper-th.md)
- [Note authoring template](docs/note-template.md)

## MVP limitations

- Public repositories only.
- Notes must be inside \`notes/\`.
- Cross-repository links must be direct GitHub Markdown links.
- Automatic title lookup, private repositories, custom editor, backend, and database are deferred.
- The current Viewer uses deterministic 3D placement; force-directed graph layout is deferred.

