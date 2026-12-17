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
- links: extracted wikilink target

The Parser preserves link occurrences in source order.
Duplicate links are not removed during parsing.

The Parser does not create graph nodes or edges.


## Parser Milestone 1

**Status:** Completed
**date: 11/12/2026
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
**date: 12/12/2026
**Milestone:** Wikilink Extraction

The Parser now supports:

- Wikilink extraction using target syntax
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


## Copyright Guard Contract

### Responsibility

The Copyright Guard evaluates parsed document content
against available copyright fingerprints.

Its purpose is to detect potential similarities
with protected source materials.

It does not determine legal copyright infringement.

### Input

The Copyright Guard receives the Parser output:

- raw: Original Markdown document
- metadata: Parsed document metadata
- body: Markdown body content
- links: Extracted wikilink targets

### Output

The Copyright Guard returns:

- decision: Processing decision
- matches: Detected fingerprint matches
- reason: Explanation of the decision

### Supported Decisions

- allow: Allow the document to continue processing.
- block: Stop the document from continuing.
- redact: Mask selected content before continuing.
- metadata-only: Continue using metadata without the document body.

### Limitations

- Similarity does not automatically establish copyright infringement.
- Detection accuracy depends on fingerprint coverage and matching methods.
- The initial implementation does not perform legal determinations.
- The system must distinguish detected similarities from policy decisions.

  
### Fingerprint Data Structure

The Fingerprint Schema defines the data structure
used to represent source materials.

Each fingerprint record contains:

- id: Unique fingerprint identifier
- source: Source document metadata
- algorithm: Fingerprint generation algorithm
- fingerprint: Generated fingerprint value
- version: Schema version

### Fingerprint Algorithms

The system distinguishes two matching approaches:

- Exact Matching:
  Uses cryptographic hash functions such as SHA-256.

- Similarity Matching:
  Evaluates approximate similarity using techniques
  such as MinHash or SimHash.

 
### Fingerprint Pipeline

Status: Implemented

Responsibility:

The Fingerprint Pipeline coordinates the Parser,
Fingerprint Generator, and Fingerprint Record modules.

Processing Flow:

1. Receive Markdown input.
2. Parse Markdown into metadata and body.
3. Generate SHA-256 fingerprint from the parsed body.
4. Create a structured Fingerprint Record.
5. Return the generated record.

Implementation:
- File: packages/core/fingerprint-pipeline.js
- Function: createNoteFingerprintRecord()

Testing:
- File: packages/core/test/fingerprint-pipeline.test.js
- 2 tests
- All tests passed

Limitations:
- Record ID must be provided by the caller.
- Fingerprinting uses the parsed body only.
- Similarity detection is not implemented.


These approaches serve different purposes
and must not be treated as interchangeable.


### Fingerprint Generator Implementation

Status: Implemented

The Fingerprint Generator creates SHA-256
hashes from text input.

Implementation:
- File: packages/core/fingerprint.js
- Algorithm: SHA-256
- Output: Hexadecimal hash string

### Fingerprint Record

Status: Implemented

Responsibility:

The Fingerprint Record module creates a structured
record containing fingerprint data and source metadata.

Implementation:
- File: packages/core/fingerprint-record.js
- Function: createFingerprintRecord()

Input:
- id
- source metadata
- fingerprint value

Output:
- id
- source
- algorithm
- fingerprint
- version

Default values:
- algorithm: sha256
- version: 1
- Missing source metadata fields: null

Validation:
- id must be a non-empty string
- source must be an object
- fingerprint must be a non-empty string

Testing:
- File: packages/core/test/fingerprint-record.test.js
- 3 tests
- All tests passed

The module does not generate fingerprints
or perform similarity detection.

### Fingerprint Pipeline

Status: Implemented

Responsibility:

The Fingerprint Pipeline coordinates the Parser,
Fingerprint Generator, and Fingerprint Record modules.

Processing Flow:

1. Receive Markdown input.
2. Parse Markdown into metadata and body.
3. Generate SHA-256 fingerprint from the parsed body.
4. Create a structured Fingerprint Record.
5. Return the generated record.

Implementation:
- File: packages/core/fingerprint-pipeline.js
- Function: createNoteFingerprintRecord()

Testing:
- File: packages/core/test/fingerprint-pipeline.test.js
- 2 tests
- All tests passed

Limitations:
- Record ID must be provided by the caller.
- Fingerprinting uses the parsed body only.
- Similarity detection is not implemented.

#### Input Validation

The Fingerprint Record module validates input data before creating a record to ensure that the resulting data structure is valid.

The validation rules are:

- `id` must be a non-empty string.
- `source` must be an object and must not be `null` or an array.
- `fingerprint` must be a non-empty string.

These checks help prevent invalid input data from entering the fingerprint processing pipeline and reduce potential runtime errors.

#### Testing

Additional test cases were added to verify that the module rejects invalid `source` values, including `null` and arrays.

The latest Core Test Suite result:

- Total tests: 19
- Passed: 19
- Failed: 0

#### Metadata Field Validation

The Fingerprint Record module also validates individual metadata fields within the `source` object.

The following fields are supported:

- `title`
- `author`
- `url`

Each field must contain a string or `null`. Undefined values are also accepted and converted to `null` when constructing the record.

If a field contains an unsupported data type, the module throws a `TypeError`.

This validation ensures consistent metadata types across fingerprint records.

#### Additional Testing

A test case was added to verify that invalid metadata field types are rejected.

The latest Core Test Suite result:

- Total tests: 20
- Passed: 20
- Failed: 0

#### Pipeline and Record Validation

The Fingerprint Pipeline delegates record validation to the Fingerprint Record module rather than duplicating validation logic.

When the pipeline receives an invalid record identifier, the Record Constructor rejects the input by throwing a `TypeError`.

This design keeps validation responsibilities centralized within the module responsible for constructing fingerprint records.

#### Additional Integration Testing

An integration test was added to verify that invalid identifiers are rejected through the pipeline.

The latest Core Test Suite result:

- Total tests: 21
- Passed: 21
- Failed: 0
  
#### Missing Markdown Input Validation

The Fingerprint Pipeline delegates Markdown input validation to the Parser module.

When the caller omits the `markdown` property, its value becomes `undefined`. The Pipeline passes this value to `parseNote()`, which rejects non-string input by throwing a `TypeError`.

This behavior confirms that the Pipeline relies on the Parser's existing input validation rather than duplicating the same validation logic.

#### Integration Testing

An integration test was added to verify that the Pipeline correctly propagates the error when the `markdown` property is missing.

The latest Core Test Suite result:

- Total tests: 22
- Passed: 22
- Failed: 0
- 
#### Invalid Markdown Input Type

An additional integration test was added to verify that the Fingerprint Pipeline rejects Markdown input with an unsupported data type.

For example, when the caller provides a numeric value instead of a string, the Pipeline passes the value to the Parser, which rejects it by throwing a `TypeError`.

This test confirms that the Parser maintains its input type contract when invoked through the Fingerprint Pipeline.

The latest Core Test Suite result:

- Total tests: 23
- Passed: 23
- Failed: 0

### Graph Builder — Initial Implementation

The Graph Builder transforms a collection of Markdown notes into a graph structure containing nodes and edges.

Its implementation consists of three main stages:

1. **Node Construction:** Each Markdown note is parsed using the existing Parser. The resulting node contains its `id`, `metadata`, and `body`.
2. **Title Indexing:** A `Map` is created to associate each note's `metadata.title` with its corresponding ID.
3. **Edge Construction:** The Graph Builder reads Wikilinks from the Parser output and creates relationships between source and target nodes.

Wikilinks are resolved using exact, case-sensitive matching against `metadata.title`.

When a target note cannot be found, the Graph Builder preserves the reference as an unresolved edge:

- `target`: `null`
- `resolved`: `false`

This approach preserves references to notes that are not currently present in the input collection.

#### Graph Builder Tests

Four initial test cases were added:

- Creates nodes from Markdown notes.
- Resolves Wikilinks using note titles.
- Preserves unresolved Wikilinks.
- Handles an empty collection.

Latest Core Test Suite result:

- Total tests: 28
- Passed: 28
- Failed: 0

The initial implementation confirms that the Graph Builder integrates with the existing Markdown Parser and produces the expected graph structure.

Duplicate title handling, identifier validation, and more advanced graph management remain outside the scope of this initial implementation.

### GitHub Data Ingestion — Initial Implementation

The GitHub Data Ingestion module transforms repository file data into a standardized format for the ATP Rhizome Core.

In the initial implementation, the module receives repository information and a collection of files that have already been retrieved. Direct GitHub API integration is not included yet.

The ingestion process consists of:

1. Validating the repository identifier and file collection.
2. Filtering files with `.md` and `.markdown` extensions.
3. Generating note identifiers from the repository name and file path.
4. Returning standardized `{ id, markdown }` objects.

Example identifier:

`owner/repository:notes/philosophy.md`

The original Markdown content is preserved without modification so that the Markdown Parser can process it in the next stage.

#### GitHub Data Ingestion Tests

The initial test cases cover:

- Ingesting Markdown files from a repository.
- Ignoring non-Markdown files.
- Supporting the `.markdown` extension.
- Handling an empty file collection.

Latest Core Test Suite result:

- Total tests: 32
- Passed: 32
- Failed: 0

The implementation confirms that repository file data can be transformed into the format expected by the Core.

Actual GitHub API retrieval remains outside the scope of this initial implementation and will be handled by a separate Retrieval component.

## GitHub Data Retrieval — Initial Implementation

GitHub Data Retrieval retrieves Markdown files from public GitHub repositories through the GitHub REST API.

### Responsibilities

- Accept repository owner, repository name, and branch.
- Retrieve the repository file tree using the Git Trees API.
- Filter files with `.md` and `.markdown` extensions.
- Retrieve each Markdown file through the Git Blobs API.
- Decode Base64 blob content into UTF-8 text.
- Return file records containing `path` and `content`.

### Testability

The module accepts an injectable `fetchImpl` dependency. This allows tests to simulate GitHub API responses without making real network requests.

### Test Coverage

The initial tests cover:

- Retrieving Markdown files.
- Ignoring non-Markdown files.
- Handling repositories without Markdown files.

**Current test status:** 35 tests passed, 0 failed.

### Limitations

- The current implementation targets public repositories.
- Large or truncated Git Trees responses are not fully handled.
- Pagination is not implemented.
- The current test results use mocked API responses and do not verify live GitHub API connectivity.

GitHub Data Retrieval is responsible only for retrieving file data. GitHub Data Ingestion transforms the retrieved files into the internal note format.

### Copyright Guard — Exact-Match Detection

The initial Copyright Guard implementation detects exact content matches using SHA-256 fingerprints.

It accepts a parsed note and a collection of fingerprint records. The system generates a fingerprint from the note body and compares it against the stored records.

The guard supports the following decisions when an exact match is found:

- `block` — blocks the matching content.
- `redact` — returns an empty body.
- `metadata-only` — returns the note metadata without the body.

When no exact match is found, the decision is `allow`.

Input validation is included for parsed notes, fingerprint record collections, and supported decision values.

The implementation is covered by seven dedicated tests. The complete Core test suite currently reports **42 passing tests and 0 failures**.

**Current limitation:** This implementation detects only exact full-body matches. Partial copying and modified text are not detected at this stage.

### Repository Pipeline Integration

The Repository Pipeline integrates the three main data-processing modules into a single workflow.

The pipeline consists of:

1. **GitHub Retrieval:** Retrieves Markdown files from a GitHub repository.
2. **GitHub Ingestion:** Converts retrieved files into Note records, using the repository identifier and file path to construct each note ID.
3. **Graph Builder:** Parses the notes and constructs graph nodes and edges from Wikilinks.

The `repository-pipeline.js` module coordinates these operations. It accepts the repository owner, repository name, and branch, then returns the resulting graph structure.

Integration tests cover graph construction from multiple Markdown files, filtering non-Markdown files, and handling repositories with no Markdown files.

The complete Core test suite currently reports **45 passing tests and 0 failures**. GitHub API responses are mocked during these tests; live API integration has not yet been verified.

### Similarity Engine — Character N-gram and Jaccard Similarity

The initial Similarity Engine evaluates text similarity using Character N-grams and Jaccard Similarity.

The process normalizes text using Unicode NFC, lowercases characters, and normalizes whitespace. It then generates unique character shingles of a configurable size.

Similarity is calculated using the Jaccard coefficient, based on the intersection and union of the two shingle sets.

The test suite covers shingle generation, identical text, case and whitespace normalization, partial similarity, empty text, and invalid inputs.

The complete Core test suite currently reports **52 passing tests and 0 failures**.

**Current limitations:** The Similarity Engine remains an independent module. It has not yet been integrated into the Copyright Guard, and no threshold has been validated against a representative dataset. Similarity scores are indicators for further review, not legal determinations.

### Similarity Search — Multi-Source Comparison

The Similarity Engine now supports multi-source similarity search through `findSimilarContent()`.

The function accepts a target text, a collection of source records, and a configurable similarity threshold. It calculates Jaccard Similarity for each source, returns records meeting the threshold, and sorts the results in descending similarity order.

Input validation covers threshold values and source record structures.

Six additional tests cover threshold matching, result ordering, empty results, empty source collections, and invalid inputs.

The complete Core test suite currently reports **58 passing tests and 0 failures**.

**Current limitation:** The threshold is configurable but has not been calibrated against a representative dataset. Similarity results are intended to support further review rather than make automatic legal determinations.

### Copyright Guard Integration — Exact and Similarity Matching

The Copyright Guard now supports two levels of content matching: Exact Match and Similarity Match.

**Exact Match** uses SHA-256 fingerprints to detect identical note bodies. When a match is found, the guard applies the configured decision: `block`, `redact`, or `metadata-only`.

**Similarity Match** uses Character N-grams and Jaccard Similarity to identify potentially similar content. Sources meeting the configured threshold are returned with the `review` decision for further examination.

Exact Match takes priority over Similarity Match. The guard checks fingerprints first and returns immediately when an exact match is found.

Additional tests cover similarity detection, exact-match priority, threshold filtering, empty source collections, and invalid inputs.

The complete Core test suite currently reports **64 passing tests and 0 failures**.

**Current limitations:** Similarity thresholds have not yet been calibrated against a representative dataset. A `review` result is an indicator for further inspection, not a legal determination.

### Graph View Model — 3D Position Mapping

The Graph View Model transforms the graph structure produced by the Graph Builder into data suitable for three-dimensional visualization.

The `graph-view-model.js` module accepts nodes and edges and produces a view model containing labels, three-dimensional positions, and relationship data.

Initial node positions are generated using the Fibonacci Sphere distribution. Each node receives an `(x, y, z)` coordinate on a unit sphere.

The model preserves both resolved and unresolved edges, allowing the visualization layer to distinguish successfully connected notes from unresolved references.

Tests cover 3D position generation, unit-sphere placement, label assignment, edge preservation, empty graphs, and invalid graph inputs.

The complete Core test suite currently reports **72 passing tests and 0 failures**.

**Current limitations:** This module only prepares visualization data and initial positions. It does not render a 3D scene, implement node interactions, or perform force-directed graph layout.

## 3D Graph Viewer

### Purpose

The 3D Graph Viewer provides an interactive visual representation of relationships between notes in ATP Rhizome.

It consumes structured graph data from the Graph View Model and renders nodes and edges in a three-dimensional environment using Three.js.

### Rendering Architecture

The viewer architecture consists of three main components:

1. **Core Graph Processing:** Builds the graph and processes relationships between notes.
2. **Graph View Model:** Converts graph data into a presentation-ready structure containing node identifiers, labels, edge information, and 3D coordinates.
3. **3D Viewer:** Uses Three.js and WebGL to render graph nodes and their connections.

This separation keeps graph processing independent from the presentation layer and allows the viewer interface to evolve without changing the underlying graph logic.

### Three-Dimensional Node Positioning

The Graph View Model uses a Fibonacci Sphere distribution to calculate initial node positions.

Each node receives three-dimensional coordinates (X, Y, Z), which can be directly mapped to Three.js objects.

### Edge Rendering

Edges represent relationships between source and target nodes.

Only resolved edges with valid source and target nodes are rendered as visible connections in the initial viewer implementation. Unresolved relationships remain part of the graph data but are not rendered as connecting lines.

### User Interaction

The initial viewer design supports:

- OrbitControls for rotating and zooming the graph.
- Raycasting for detecting node selection.
- Basic note-label display when a node is selected.

### Initial Development Scope

The first implementation focuses on validating the rendering pipeline using sample graph data before connecting to live GitHub repository data.

The initial scope includes node rendering, edge rendering, camera interaction, and basic node selection.

The interface layout and visual styling will be refined later based on the UX/UI design prepared in Figma.

## 3D Viewer Implementation

### Viewer Structure

The initial 3D Viewer implementation is organized under `apps/viewer/` and consists of three files:

- `index.html`: Defines the viewer document structure and interface elements.
- `style.css`: Defines the initial layout and visual styling.
- `viewer.js`: Implements graph rendering and user interaction.

This structure separates document markup, presentation, and application logic.

### Technology Stack

The viewer uses Three.js to render 3D objects through WebGL and JavaScript ES Modules to import the required libraries and the existing Core Graph View Model.

Additional components include:

- OrbitControls for camera rotation and zoom.
- Raycaster for detecting selected 3D objects.

### Rendering Pipeline

The initial implementation uses sample graph data as input.

The graph is passed to `createGraphViewModel()` to obtain presentation-ready node coordinates and edge information.

Nodes are rendered as 3D sphere objects, while resolved edges are rendered as connecting lines between valid source and target nodes.

Raycasting is used to detect node selection and display the selected note label.

### Initial Scope and Limitations

The current implementation uses sample data and has not yet been connected to live GitHub repository data.

Browser-based verification is still required, including graph rendering, camera controls, node selection, and viewport resizing.

Future work will integrate repository data and refine the interface according to the UX/UI design prepared in Figma.

## Landing Page

A root-level `index.html` has been added to serve as the main entry point for the ATP Rhizome website.

The landing page introduces the project and provides navigation to the 3D Graph Viewer located at `apps/viewer/`.

Separating the landing page from the viewer establishes a clear entry point for visitors and distinguishes project introduction from interactive graph exploration.

## External Graph Data

The 3D Viewer has been updated to separate graph data from its rendering logic. Graph data is now stored in `apps/viewer/graph-data.json`.

The `apps/viewer/viewer.js` module uses `fetch()` to retrieve the JSON file, checks the response status, parses the response with `response.json()`, and passes the resulting data to `createGraphViewModel()`.

This separation allows graph nodes and edges to be modified independently of the Viewer implementation.

**Verification Results**

- Successfully loaded three nodes from the JSON data file.
- Successfully rendered the connections between nodes.
- Successfully rotated the graph using mouse interaction through OrbitControls.

These behaviors were manually verified through the deployed GitHub Pages application.

## Browser-Compatible GitHub Retrieval

The `packages/core/github-retrieval.js` module has been updated to support browser environments.

The Node.js `Buffer` API previously used for Base64 decoding has been replaced with browser-compatible Web APIs: `atob()`, `Uint8Array`, and `TextDecoder`.

This change reduces the module's dependency on Node.js-specific APIs and supports UTF-8 text decoding, including Thai-language Markdown content.

**Test Results**

- Added a Unit Test for UTF-8 content decoding.
- All 73 tests passed.
- No test failures were reported.

These results verify the retrieval module at the unit-test level. Full browser integration of the Core Pipeline has not yet been verified.

## GitHub Repository Integration and Dynamic Graph Rendering

The ATP Rhizome viewer has been integrated with the Core Pipeline to generate graph data directly from Markdown files stored in a GitHub repository, replacing the previous static JSON-based data loading approach.

The integration uses `buildRepositoryGraph()` as the entry point for repository processing. The pipeline retrieves Markdown files through GitHub Retrieval, converts them into Note objects through GitHub Ingestion, parses their metadata and Wikilinks, and constructs graph nodes and edges through the Graph Builder.

The resulting graph is passed to `createGraphViewModel()`, which transforms the graph structure into a representation suitable for three-dimensional visualization, including node positions and relationship data.

The viewer now loads repository data directly through the Core Pipeline. Loading status and error handling have also been added to provide feedback during the data retrieval and graph construction process.

### Initial Integration Results

The integration was tested on GitHub Pages using the repository `Yarnwarut105/atp-rhizome-00`.

The viewer successfully retrieved and displayed two Markdown-based nodes:

- `docs/architecture.md`
- `README.md`

Each node can be selected to display its details in the viewer.

This implementation establishes the initial connection between GitHub-hosted Markdown content, the Core Pipeline, and the Three.js visualization layer. It provides the foundation for future repository-based knowledge graph exploration.

### Viewer Graph Validation — Unresolved Wikilink Resolution

**Status:** Completed

**Problem**

The Viewer initially reported one unresolved link originating from `docs/architecture.md`, with `targetTitle` set to `target`.

**Root Cause**

The architecture documentation contained [[target]'] as a syntax example. The Parser correctly interpreted this pattern as a Wikilink, causing the Graph Builder to generate an unresolved edge.

**Resolution**

Updated the example text in `docs/architecture.md` to avoid using actual Wikilink syntax in explanatory documentation.

**Validation Results**

- Nodes: 2
- Resolved Links: 0
- Unresolved Links: 0

**Outcome**

The Viewer successfully loaded and rendered the repository graph without unresolved links caused by documentation examples.

### Core and 3D Viewer Integration

The Viewer successfully retrieves repository data through the Repository Pipeline and transforms the result into a Graph View Model for rendering with Three.js.

The current deployment generates 2 nodes, with 0 resolved links and 0 unresolved links. This confirms that the basic repository retrieval, graph construction, and visualization pipeline is functioning as expected.

### Node Detail Integration

The Viewer now connects the Graph View Model to the Node Details panel. When a user selects a graph node, the interface displays the corresponding note title, metadata, and body.

Node data is passed through the Three.js object's `userData` property, allowing the node selection handler to access the associated note information. In the MVP implementation, note content is displayed as raw Markdown using `textContent`, preventing repository content from being interpreted as HTML.

Deployment testing on GitHub Pages confirmed that the Viewer can retrieve repository data, build the 3D graph, and display the selected node's details successfully.

## Backend Foundation

### Purpose

The Backend Foundation establishes the server-side architecture for ATP Rhizome. It acts as the coordination layer between the Frontend, GitHub Integration, and Core Engine.

The architecture separates responsibilities to support future API expansion while keeping the server entry point simple.

### Project Structure

The backend is organized into three primary components:

- **Server:** Responsible for starting the HTTP server and configuring the listening port.
- **Application:** Composes and manages API routes.
- **Routes:** Handle requests for individual API endpoints.

The initial structure is:

```text
apps/server/
└── src/
    ├── server.js
    ├── app.js
    └── routes/
        └── health.js
```

### HTTP API

The backend provides a health check endpoint:

`GET /api/health`

Successful requests return HTTP 200 with JSON data describing the service status and service name.

Unknown endpoints return HTTP 404 using a consistent JSON error structure.

### Separation of Responsibilities

Separating the server entry point, application composition, and route handlers reduces coupling between components.

The application entry point can register additional routes without placing all request-handling logic inside `server.js`.

### Future Development

The Backend Foundation is intended to support the following components:

- GitHub App Integration for authentication-related workflows and repository authorization.
- Repository API for accessing repositories granted to the application.
- Notes API for creating, retrieving, updating, and storing Notes.
- Graph API for delivering Core-generated graph data to the Frontend.

Sensitive credentials, including the GitHub App private key and access tokens, must remain on the backend and must not be exposed to the Frontend.

At this stage, the architecture and initial implementation have been defined. Runtime testing and deployment remain pending.

### GitHub App Integration and Authentication

ATP Rhizome uses a GitHub App as its primary integration mechanism for accessing member repositories. GitHub repositories remain the source of truth for Notes, avoiding the need for a centralized database to store user-generated content.

The integration consists of two separate authentication responsibilities.

**User Authentication**

The backend uses the GitHub OAuth web application flow to identify users. The authorization request uses a cryptographically random `state` value for CSRF protection and PKCE with the S256 challenge method to protect the authorization code exchange.

**GitHub App Installation**

The GitHub App installation defines which repositories the application is authorized to access. The backend uses installation access tokens to make GitHub API requests within the permissions and repository scope granted to the installation.

**Module Responsibilities**

- `github-app.js`: Provides public GitHub App configuration and generates the installation URL. Public configuration is separated from private credentials.
- `installation.js`: Parses and validates the format of installation callback parameters.
- `authentication.js`: Designed to create GitHub authorization requests and validate OAuth callback parameters.

**Security Requirements**

Installation IDs received from callback parameters are untrusted input. The backend must verify the installation and its relationship to the authenticated user before accessing repository resources.

Client secrets, private keys, and access tokens must remain on the backend. OAuth state and PKCE code verifiers must be stored securely for the duration of the authorization flow.

User access tokens and installation access tokens serve different purposes and must not be treated as interchangeable.

### OAuth Session Management

ATP Rhizome requires temporary server-side session storage while users are redirected to GitHub for authentication and subsequently returned to the backend.

The Session Store holds the OAuth State and PKCE Code Verifier. Each session is associated with a cryptographically secure random session identifier.

Sessions have a 10-minute expiration period and are consumed and deleted when retrieved to prevent reuse.

The initial implementation uses an in-memory JavaScript Map to support development without requiring a centralized database.

This implementation is a development prototype, not a production-ready session solution. Sessions are lost when the server restarts, and in-memory storage does not support multiple server instances.

Before production deployment, the session mechanism must be upgraded to an appropriate persistent or shared session store and integrated with secure cookies, including HttpOnly, Secure, and SameSite settings, alongside session fixation protections.

**Implementation Status**

The GitHub App configuration and installation callback parsing modules have been created. The authentication flow is under development and still requires secure session handling, authorization code exchange, and authorization verification.

Live callback and GitHub API integration testing remain pending until a backend deployment URL and registered callback URL are available.

### GitHub Authentication Route

The backend provides an HTTP route to initiate GitHub authentication. This route creates the authorization request and coordinates with the OAuth Session Store.

When a user accesses `/api/github/auth`, the backend generates an OAuth State and PKCE Code Verifier, stores them in the server-side session store, and issues an HttpOnly, SameSite=Lax session cookie before redirecting the browser to the GitHub authorization endpoint.

The cookie has a 10-minute lifetime and is restricted to the OAuth callback path. The Secure attribute is enabled in the production environment.

This design separates HTTP route handling from authentication logic and prevents sensitive OAuth session values from being exposed to browser-side JavaScript.

**Status:** Route structure prepared. Live redirect and callback testing remain pending until the backend deployment URL and GitHub callback URL are configured.

### OAuth Callback Handling

The backend defines an OAuth callback endpoint at `/api/github/auth/callback` to receive authorization responses from GitHub.

Upon receiving a callback, the backend reads the session identifier from the HttpOnly cookie and retrieves the associated OAuth State and PKCE Code Verifier from the Session Store. Each session is consumed only once.

The backend validates the State returned by GitHub against the value stored in the session before accepting the authorization code. Missing or expired sessions and mismatched State values cause the callback to be rejected.

After successful callback validation, the session cookie is cleared and a validation status is returned. Exchanging the authorization code for a User Access Token remains a separate implementation step.

### Implementation Status

The login route and OAuth callback route have been prepared. Authorization code exchange, secure user access token storage, and live GitHub integration testing remain pending.

## GitHub Authentication and OAuth Integration

### Authentication Architecture

ATP Rhizome uses a GitHub App with the OAuth Web Application Flow to authenticate users.

The authentication process is separated from repository access. OAuth authorization establishes the user's identity, while GitHub App Installation Access Tokens will be used separately for repository operations.

The authorization request includes a randomly generated `state` value and PKCE parameters using the S256 challenge method.

The OAuth state and code verifier are stored server-side through an OAuth session store. The session identifier is delivered through an HTTP-only cookie with SameSite=Lax and a callback-specific path.

### OAuth Callback Validation

The server receives the authorization callback through a dedicated endpoint.

Before accepting the authorization code, the server validates the OAuth session and compares the received state with the expected state using a timing-safe comparison.

Invalid, missing, or expired sessions are rejected.

### Authorization Code Exchange

After callback validation, the server can exchange the authorization code for a GitHub User Access Token through the GitHub OAuth token endpoint.

The exchange uses the application's Client ID, Client Secret, redirect URI, and PKCE code verifier.

Sensitive credentials and tokens remain server-side and must never be exposed to the frontend.

### GitHub User Profile Retrieval

The authentication integration includes a function for retrieving the authenticated user's profile through GitHub's `GET /user` API endpoint.

The selected profile data includes:

- GitHub User ID
- Username
- Display name
- Avatar URL
- Profile URL

This information provides the identity foundation for creating an ATP Rhizome user session.

### Token Separation

The architecture distinguishes between two token types:

- **User Access Token:** Used for authenticated user operations and retrieving user identity.
- **Installation Access Token:** Used for repository operations within the permissions granted to a GitHub App installation.

These tokens serve different purposes and must be handled independently.

### Implementation Status

The following components have been added to the server-side codebase:

- GitHub OAuth authorization request generation
- OAuth state and PKCE generation
- Server-side OAuth session storage
- OAuth callback validation
- Authorization code exchange function
- GitHub authenticated user profile retrieval function

The complete end-to-end authentication flow has not yet been verified in a deployed environment.

Token persistence, ATP Rhizome user session creation, installation authorization verification, and integration testing remain pending.

## User Authentication and Session Management

### OAuth Integration

ATP Rhizome connects GitHub OAuth authentication to its backend membership system.

The backend validates the OAuth callback and retrieves the previously created OAuth session. It then exchanges the authorization code for a GitHub User Access Token using the PKCE code verifier and GitHub App credentials.

After obtaining the token, the backend requests the authenticated user's profile through the GitHub API.

The GitHub User ID serves as the primary identity identifier, while the username is retained as supporting profile information.

### User Session Management

After successful authentication, the backend creates a separate ATP Rhizome user session.

Session identifiers are generated using a cryptographically secure random generator. The server stores a SHA-256 hash of each session identifier rather than the raw identifier.

The session record contains:

- GitHub User ID
- GitHub username
- Creation timestamp
- Expiration timestamp

The prototype session lifetime is 12 hours.

The browser receives the raw session identifier through an HTTP-only cookie. SameSite protection is enabled, and the Secure attribute is enabled in production environments.

### OAuth Session and User Session Separation

The system maintains two distinct session types:

- **OAuth Session:** Temporarily stores the OAuth state and PKCE code verifier during authentication.
- **User Session:** Represents an authenticated member within ATP Rhizome.

This separation keeps the external authentication process independent from the application's internal login state.

### Session Storage Limitations

The current implementation uses an in-memory session store as a development prototype.

Sessions are lost when the server restarts. This implementation is not suitable for production deployment.

A persistent server-side session store must be introduced before production use.

### Implementation Status

The backend now includes code for:

- OAuth callback validation
- Authorization code exchange
- GitHub user profile retrieval
- ATP Rhizome user session creation
- Session cookie issuance

End-to-end verification in a deployed environment is still pending.

Session verification endpoints, logout functionality, CSRF protection, and persistent session storage remain future implementation tasks.

## OAuth Token Exchange and Authentication

After the user authorizes ATP Rhizome through GitHub OAuth, the backend receives an authorization code through the OAuth callback.

The backend exchanges this authorization code for an access token using an HTTP POST request. OAuth credentials and exchange parameters are sent in the request body rather than exposed in the URL.

The authentication flow uses OAuth State validation and PKCE with the S256 challenge method to protect the authorization process.

After receiving the access token, the backend requests the authenticated GitHub user's profile through the GitHub REST API. It then creates an application-level user session.

The session identifier is delivered through an HttpOnly cookie with SameSite protection and the Secure attribute in production environments.

## Authentication Status Endpoint

ATP Rhizome provides `GET /api/auth/me` to allow the frontend to determine whether the current user has an active authenticated session.

The backend reads the session identifier from the `atp_session` cookie and validates it against the User Session Store.

- **HTTP 200:** The session is valid. The endpoint returns the authenticated user's ID and username.
- **HTTP 401:** The session is missing, invalid, or expired.

The endpoint does not expose the session identifier or GitHub access token to the frontend.

The current implementation uses an in-memory session store as a development prototype. Persistent session storage and additional production security controls remain future implementation tasks.

## Logout and CSRF Origin Validation

ATP Rhizome provides a logout endpoint through `POST /api/auth/logout`, allowing authenticated users to terminate their application sessions.

Before processing a logout request, the backend validates the request's Origin against the configured `APP_ORIGIN` environment variable.

Requests with a missing or unauthorized Origin are rejected with HTTP 403.

After successful validation, the backend invalidates the associated user session in the User Session Store and instructs the client to clear the `atp_session` cookie.

The session cookie uses the HttpOnly and SameSite=Lax attributes, with the Secure attribute enabled in production environments.

The current implementation uses an in-memory session store. The `APP_ORIGIN` value must be configured to match the actual frontend origin before logout can be tested.

Additional security controls and persistent session storage remain necessary before production deployment.

## Logout and Origin Validation

ATP Rhizome supports user logout through the `POST /api/auth/logout` endpoint.

Before processing a logout request, the server validates the request's Origin against the configured `APP_ORIGIN` environment variable.

If the Origin is missing, does not match the configured frontend Origin, or `APP_ORIGIN` is not configured, the server rejects the request with HTTP 403 and preserves the existing user session.

When validation succeeds, the server:

- Invalidates the associated user session.
- Clears the `atp_session` cookie.
- Returns a successful logout response.

The authentication status endpoint, `GET /api/auth/me`, is also used to verify that an invalidated session can no longer authenticate the user.

### Testing

Integration tests cover:

- Successful logout with a valid Origin.
- Rejection of an incorrect Origin.
- Rejection of requests without an Origin.
- Rejection when `APP_ORIGIN` is not configured.
- Session invalidation after logout.

All 101 automated tests passed with zero failures.

**Security note:** Origin validation provides one layer of CSRF protection. It should not be considered a complete security solution on its own.

## GitHub App JWT Generation

ATP Rhizome introduces `app-jwt.js` to generate JSON Web Tokens (JWTs) for GitHub App authentication before making App-level GitHub API requests.

The JWT uses the RS256 signing algorithm. The GitHub App Client ID is used as the issuer (`iss`), and the App's private key is used to sign the token.

The JWT payload contains:

- `iss`: GitHub App Client ID.
- `iat`: Issued-at timestamp, set 60 seconds in the past to account for clock drift.
- `exp`: Expiration timestamp, set within the allowed 10-minute lifetime.

The Client ID and private key are read from backend environment variables. The private key is never exposed to the frontend.

### Testing

Automated tests cover JWT structure, header and payload claims, RSA signature verification, and missing configuration handling.

All 106 automated tests passed with zero failures.

**Note:** Tests use a generated RSA key pair. Authentication against the actual GitHub API has not yet been performed.

### GitHub App Installation Ownership Verification

The system introduces `userCanAccessInstallation()` to verify whether an authenticated GitHub user can access a specified GitHub App Installation.

The function uses GitHub API endpoint `GET /user/installations`, authenticated with the GitHub OAuth User Access Token stored on the backend. It supports paginated responses.

The requested `installation_id` is compared against the installations returned by GitHub. The function returns `true` when a matching installation is found and `false` when no match exists. API failures and invalid responses are treated as errors rather than being interpreted as missing access.

Seven unit tests were added to cover callback parsing, installation access checks, pagination, and error handling.

Test results: All 113 tests passed with zero failures.

At this stage, the verification function has been tested independently but has not yet been connected to an HTTP route.
