# ATP Rhizome — Software Architecture

## 1. Overview

ATP Rhizome is a decentralized rhizomatic
reading network built around GitHub.

## 2. Core Components

- Parser
- Copyright Guard
- Graph Builder
- Viewer

## 6. Parser Output Contract

The Parser returns a structured object containing:

- metadata: YAML frontmatter fields
- body: Markdown content without frontmatter
- links: extracted wikilink targets

The Parser preserves link occurrences in source order.
Duplicate links are not removed during parsing.

The Parser does not create graph nodes or edges.
