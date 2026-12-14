
import { retrieveGitHubNotes } from "./github-retrieval.js";
import { ingestGitHubNotes } from "./github-ingestion.js";
import { buildGraph } from "./graph-builder.js";

export async function buildRepositoryGraph({
  owner,
  repository,
  branch,
  fetchImpl = fetch
}) {
  const files = await retrieveGitHubNotes({
    owner,
    repository,
    branch,
    fetchImpl
  });

  const notes = ingestGitHubNotes({
    repository: `${owner}/${repository}`,
    files
  });

  return buildGraph(notes);
}
