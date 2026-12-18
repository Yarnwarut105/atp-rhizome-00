# UI structure (wireframe brief for Figma)

The pages are unstyled on purpose. `apps/wireframe.css` only draws boxes (dashed lines) and layout. Design freely; keep the element IDs so the scripts keep working.

## 1. Home — `index.html`
Header (name, links: About, Graph, Write) · hero (title, short text, "Explore 3D Graph" button) · footer.

## 2. Graph — `apps/viewer/index.html`
| Region | ID | Content |
|---|---|---|
| Header | `viewer-header` | Name, tagline, "Write a Note", "How to read the graph" (collapsible) |
| Toolbar | `toolbar` | `search`, `type-filters` (6 toggles), "Group repositories" (`repository-url`, `import-button`, `share-button`, `repository-list` with Remove buttons) |
| Canvas | `graph` | 3D graph |
| Note list | `note-list` | One button per Note; the selected one is marked |
| Note panel | `node-details` | `node-title`, `node-metadata`, `open-note`, `reply-note`, `node-body`, `node-links` (Links to / Linked from / Same plateau) |
| Status line | `viewer-status` | Loading, counts, errors |

Graph elements: sphere = Note (color = type) · diamond = plateau · dark line = link · light line = same plateau · selected Note is larger and unrelated items fade.

States to design: loading · no Notes yet · Note selected · repository list empty (public graph) or filled · one repository failed to load · share link copied · 3D not available.

## 3. Editor — `apps/editor/index.html`
| Step | IDs | Content |
|---|---|---|
| Connect | `connect`, `repository`, `token` | Repository, token, token instructions (collapsible) |
| Choose | `note-select` | New Note or an existing one |
| Write | `editor`, `title`, `type`, `plateau`, `pages`, `body` | Note fields |
| Relationships | `link-target`, `add-link`, `connections` | Pick a Note, explain why it is linked, remove |
| Actions | `draft`, `save`, `delete` | Draft toggle, save, delete |
| Status | `status` | Progress, success, errors |

States to design: not connected · new Note · editing (delete visible) · saving · saved · error.

## 3b. Write — `apps/write/index.html` (default way to write)
Repository field, optional plateau, "Replying to" line, "Open the GitHub editor" button, a first-time setup box (create `.atp-rhizome.yml`), and short "After you commit" steps. Opens GitHub's own editor with a prefilled Note, so no token is needed. States: idle · checking · repository not found or private · setup needed · opening.

## 4. My Rhizome — `apps/dashboard/index.html`
Signed out · signed in (profile, GitHub App notice, repository cards, add existing repository, create new repository). Needs the backend in `apps/server/`.

## Screen sizes
Desktop: graph left, side panel 360px right. Below 760px: stacked.

## What to send back
Desktop and mobile frames for pages 1–3 with the states above, plus colors (including the six Note types), fonts, and spacing.
