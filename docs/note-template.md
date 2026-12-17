# ATP Rhizome Note Template

Copy only the block below into a new `.md` file inside your `notes/` directory. The first line of the file must be `---`.

```markdown
---
id: "REPLACE-WITH-A-NEW-UUID"
title: "Your note title"
author: "your-github-username"
type: "interpretation"
date: "YYYY-MM-DD"
plateau:
  - "Rhizome"
pages:
  - "21-25"
status: "draft"
---

Write your own interpretation, question, argument, or connection here.

## Connections

[Another Note](https://github.com/OWNER/REPOSITORY/blob/main/notes/NOTE.md)
```

- `id`: generate a new UUID for every Note (for example with `uuidgen`) and never change it.
- `type`: `interpretation`, `question`, `argument`, `connection`, or `quotation`.
- `plateau`: Notes that share a plateau are grouped together in the graph.
- `status`: change to `published` when ready. A `draft` is hidden from the graph but is still public on GitHub.
