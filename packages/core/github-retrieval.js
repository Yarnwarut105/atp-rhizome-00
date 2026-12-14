
export async function retrieveGitHubNotes({
  owner,
  repository,
  branch,
  fetchImpl = fetch
}) {
  for (const [name, value] of Object.entries({
    owner,
    repository,
    branch
  })) {
    if (typeof value !== "string" || !value.trim()) {
      throw new TypeError(`${name} must be a non-empty string`);
    }
  }

  if (typeof fetchImpl !== "function") {
    throw new TypeError("fetchImpl must be a function");
  }

  const baseUrl =
    `https://api.github.com/repos/${encodeURIComponent(owner)}` +
    `/${encodeURIComponent(repository)}`;

  const treeResponse = await fetchImpl(
    `${baseUrl}/git/trees/${encodeURIComponent(branch)}?recursive=1`
  );

  if (!treeResponse.ok) {
    throw new Error(`GitHub tree request failed: ${treeResponse.status}`);
  }

  const treeData = await treeResponse.json();

  if (!Array.isArray(treeData.tree)) {
    throw new Error("Invalid GitHub tree response");
  }

  const markdownFiles = treeData.tree.filter(file =>
    file.type === "blob" &&
    typeof file.path === "string" &&
    /\.(md|markdown)$/i.test(file.path)
  );

  const results = [];

  for (const file of markdownFiles) {
    if (typeof file.sha !== "string" || !file.sha) {
      throw new Error(`Invalid blob SHA for ${file.path}`);
    }

    const blobResponse = await fetchImpl(
      `${baseUrl}/git/blobs/${encodeURIComponent(file.sha)}`
    );

    if (!blobResponse.ok) {
      throw new Error(`GitHub blob request failed: ${blobResponse.status}`);
    }

    const blobData = await blobResponse.json();

    if (
      blobData.encoding !== "base64" ||
      typeof blobData.content !== "string"
    ) {
      throw new Error(`Invalid blob content for ${file.path}`);
    }

    const binaryString = atob(
      blobData.content.replace(/\s/g, "")
    );
    
    const bytes = Uint8Array.from(
      binaryString,
      character => character.charCodeAt(0)
    );
    
    const content = new TextDecoder("utf-8").decode(bytes);

    results.push({
      path: file.path,
      content
    });
  }

  return results;
}
