import { buildNewFileLink, buildNoteTemplate, MANIFEST_TEXT } from "../../packages/core/github-new-note-link.js";
import { normalizeRepositories } from "../../packages/core/share-link.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const KEY = "atp-write-repository";

const reply = params.get("reply")?.startsWith("https://github.com/")
  ? { url: params.get("reply"), title: params.get("title") ?? "Note" } : null;
if (reply) {
  $("reply").hidden = false;
  $("reply-title").textContent = reply.title;
}
$("plateau").value = params.get("plateau") ?? "";
try { $("repository").value = localStorage.getItem(KEY) ?? ""; } catch { /* optional */ }

async function defaultBranch(repository) {
  try {
    const response = await fetch("https://api.github.com/repos/" + repository);
    if (response.status === 404) throw new Error("not found");
    if (response.ok) {
      const info = await response.json();
      if (info.private) throw new Error("private");
      return info.default_branch;
    }
  } catch (error) {
    if (["not found", "private"].includes(error.message)) throw error;
  }
  return "main";
}

const hasManifest = async (repository, branch) => {
  try {
    const response = await fetch("https://raw.githubusercontent.com/" + repository + "/" + encodeURIComponent(branch) + "/.atp-rhizome.yml");
    return response.ok;
  } catch { return true; } // unknown: do not nag
};

$("form").addEventListener("submit", async event => {
  event.preventDefault();
  const [repository] = normalizeRepositories([$("repository").value]);
  if (!repository) {
    $("status").textContent = "Enter username/repository.";
    return;
  }
  $("open").disabled = true;
  $("status").textContent = "Checking…";
  try {
    localStorage.setItem(KEY, repository);
  } catch { /* optional */ }
  try {
    const branch = await defaultBranch(repository);
    const plateau = $("plateau").value.split(",").map(item => item.trim()).filter(Boolean);
    const { id, date, content } = buildNoteTemplate({ owner: repository.split("/")[0], plateau, reply });
    const link = buildNewFileLink({
      repository, branch, filename: "notes/" + date + "-" + id.slice(0, 8) + ".md", content
    });

    const needsManifest = !(await hasManifest(repository, branch));
    $("setup").hidden = !needsManifest;
    $("manifest-link").href = buildNewFileLink({
      repository, branch, filename: ".atp-rhizome.yml", content: MANIFEST_TEXT
    });
    $("status").textContent = needsManifest
      ? "Create the settings file first (below), then press the button again."
      : "Opening GitHub…";
    if (!needsManifest) window.open(link, "_blank", "noopener");
  } catch (error) {
    $("status").textContent = error.message === "private"
      ? "This repository is private. Public repositories only."
      : "Repository not found. Check the name.";
  } finally {
    $("open").disabled = false;
  }
});
