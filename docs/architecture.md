# ATP Rhizome — Software Architecture

## Overview

ATP Rhizome is a decentralized rhizomatic
reading network built around GitHub.

## Core Components

- Parser
- Copyright Guard
- Graph Builder
- Viewer

## Parser Output Contract

The Parser returns a structured object containing:

- metadata: YAML frontmatter fields
- body: Markdown content without frontmatter
- links: extracted wikilink targets

The Parser preserves link occurrences in source order.
Duplicate links are not removed during parsing.

The Parser does not create graph nodes or edges.


## Parser Milestone 1

**Status:** Completed
date: 11/12/2026
**Milestone:** Raw, Metadata & Body Extraction

The initial Parser implementation supports:

- Raw Markdown preservation
- Frontmatter metadata extraction
- Markdown body extraction
- Non-string input validation

**Test Results:**
- Total tests: 4
- Passed: 4
- Failed: 0

**Limitations:**
- Frontmatter parsing supports basic key-value pairs only.
- Wikilink extraction is not implemented yet.
- Graph construction is not part of the Parser.

**Next Step:**
Implement Wikilink extraction while preserving link occurrences and source order.

## Parser Milestone 2

**Status:** Completed
date: 12/12/2026
**Milestone:** Wikilink Extraction

The Parser now supports:

- Wikilink extraction using `[[target]]` syntax
- Multiple wikilinks per document
- Source-order preservation
- Duplicate link preservation
- Empty link filtering

**Test Results:**

- Total tests: 5
- Passed: 5
- Failed: 0

**Next Step:** Review edge cases and establish the Wikilink parsing contract.

**Edge Case Tests:**

- Empty wikilink filtering
- Whitespace trimming
- Unclosed wikilink handling

**Test Results:**

- Total tests: 8
- Passed: 8
- Failed: 0

**Status:** Completed
