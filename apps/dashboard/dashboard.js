const signedOut = document.querySelector("#signed-out");
const dashboard = document.querySelector("#dashboard");
const pageStatus = document.querySelector("#page-status");
const repositoryList = document.querySelector("#repository-list");
const form = document.querySelector("#create-form");
const formMessage = document.querySelector("#form-message");
const createButton = document.querySelector("#create-button");

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });

  let body = {};
  try { body = await response.json(); } catch { /* handled below */ }

  if (!response.ok) {
    const error = new Error(body?.error?.message || "Connection error");
    error.status = response.status;
    error.code = body?.error?.code;
    throw error;
  }
  return body;
}

function showSignedOut() {
  signedOut.hidden = false;
  dashboard.hidden = true;
}

function showDashboard(user) {
  signedOut.hidden = true;
  dashboard.hidden = false;
  document.querySelector("#profile-name").textContent = user.name || user.username;
  document.querySelector("#profile-handle").textContent = `@${user.username}`;
}

function renderRepositories(repositories) {
  repositoryList.replaceChildren();
  if (!repositories.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No ATP Rhizome spaces yet. Create a repository below, or add the atp-rhizome topic to a public one.";
    repositoryList.append(empty);
    return;
  }

  for (const repository of repositories) {
    const card = document.createElement("article");
    card.className = "repo-card";
    const title = document.createElement("h3");
    title.textContent = repository.name;
    const description = document.createElement("p");
    description.textContent = repository.description || "Your Notes space on ATP Rhizome";
    const link = document.createElement("a");
    link.href = repository.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open repository on GitHub ↗";
    card.append(title, description, link);
    repositoryList.append(card);
  }
}

async function loadRepositories() {
  repositoryList.textContent = "Loading repositories…";
  const data = await api("/api/repositories");
  renderRepositories(data.repositories || []);
}

async function loadAppConfig() {
  const panel = document.querySelector("#installation-panel");
  const link = document.querySelector("#install-link");
  try {
    const config = await api("/api/github/app");
    if (config.installationUrl) {
      link.href = config.installationUrl;
      panel.hidden = false;
    }
  } catch {
    panel.hidden = true;
  }
}

async function initialize() {
  try {
    const data = await api("/api/auth/me");
    if (!data.authenticated) {
      showSignedOut();
      return;
    }
    showDashboard(data.user);
    await Promise.all([loadRepositories(), loadAppConfig()]);
  } catch (error) {
    if (error.status === 401) showSignedOut();
    else pageStatus.textContent = error.message;
  }
}

document.querySelector("#login-button").addEventListener("click", () => {
  window.location.assign("/api/github/auth");
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  try {
    await api("/api/auth/logout", { method: "POST" });
    window.location.reload();
  } catch (error) {
    pageStatus.textContent = error.message;
  }
});

document.querySelector("#refresh-button").addEventListener("click", async () => {
  try {
    await loadRepositories();
    pageStatus.textContent = "List updated";
  } catch (error) {
    pageStatus.textContent = error.message;
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  formMessage.textContent = "";
  formMessage.className = "form-message";
  const name = document.querySelector("#repository-name").value.trim();
  createButton.disabled = true;
  createButton.textContent = "Creating…";

  try {
    const result = await api("/api/repositories", {
      method: "POST",
      body: JSON.stringify({ name })
    });
    form.reset();
    formMessage.textContent = result.topicConfigured
      ? "Space created. Reloading…"
      : "Repository created, but the topic was not set. Add atp-rhizome in the repository settings.";
    formMessage.classList.add(result.topicConfigured ? "success" : "error");
    await loadRepositories();
    if (result.repository?.url) {
      const link = document.createElement("a");
      link.href = result.repository.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open repository";
      formMessage.append(" ", link);
    }
  } catch (error) {
    formMessage.textContent = error.message;
    formMessage.classList.add("error");
  } finally {
    createButton.disabled = false;
    createButton.textContent = "Create";
  }
});


const onboardInspectForm = document.querySelector("#onboard-inspect-form");
const onboardReview = document.querySelector("#onboard-review");
const onboardDirectoryList = document.querySelector("#onboard-directory-list");
const onboardMessage = document.querySelector("#onboard-message");
const inspectButton = document.querySelector("#inspect-button");
const confirmOnboardButton = document.querySelector("#onboard-confirm-button");
const confirmOnboardCheckbox = document.querySelector("#onboard-confirm-checkbox");
let inspectedRepository = null;

function setOnboardMessage(message, kind = "") {
  onboardMessage.textContent = message;
  onboardMessage.className = "form-message" + (kind ? " " + kind : "");
}

onboardInspectForm.addEventListener("submit", async event => {
  event.preventDefault();
  onboardReview.hidden = true;
  inspectedRepository = null;
  setOnboardMessage("");
  inspectButton.disabled = true;
  inspectButton.textContent = "Inspecting…";
  const name = document.querySelector("#onboard-repository-name").value.trim();
  try {
    const result = await api("/api/repositories/onboard/inspect", {
      method: "POST",
      body: JSON.stringify({ name })
    });
    inspectedRepository = result.repository;
    document.querySelector("#onboard-repository-title").textContent =
      result.repository.fullName + " — choose Note folders";
    onboardDirectoryList.replaceChildren();
    if (!result.directories.length) {
      setOnboardMessage("No folders with Markdown files, so this repository cannot join yet.", "error");
      return;
    }
    for (const directory of result.directories) {
      const label = document.createElement("label");
      label.className = "directory-option";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = directory.path;
      checkbox.addEventListener("change", updateOnboardConfirmation);
      const nameLabel = document.createElement("span");
      nameLabel.textContent = directory.path + "/";
      const count = document.createElement("small");
      count.textContent = directory.markdownFiles + " Markdown";
      label.append(checkbox, nameLabel, count);
      onboardDirectoryList.append(label);
    }
    confirmOnboardCheckbox.checked = false;
    confirmOnboardButton.disabled = true;
    onboardReview.hidden = false;
    setOnboardMessage("Folders found. Select and review them before confirming.");
  } catch (error) {
    setOnboardMessage(error.message, "error");
  } finally {
    inspectButton.disabled = false;
    inspectButton.textContent = "Inspect";
  }
});

function updateOnboardConfirmation() {
  const hasSelection = onboardDirectoryList.querySelectorAll("input:checked").length > 0;
  confirmOnboardButton.disabled = !(hasSelection && confirmOnboardCheckbox.checked);
}

confirmOnboardCheckbox.addEventListener("change", updateOnboardConfirmation);

confirmOnboardButton.addEventListener("click", async () => {
  if (!inspectedRepository || confirmOnboardButton.disabled) return;
  const notePaths = [...onboardDirectoryList.querySelectorAll("input:checked")]
    .map(input => input.value);
  confirmOnboardButton.disabled = true;
  confirmOnboardButton.textContent = "Saving…";
  setOnboardMessage("Creating the manifest and setting the topic…");
  try {
    const result = await api("/api/repositories/onboard", {
      method: "POST",
      body: JSON.stringify({
        name: inspectedRepository.name,
        notePaths,
        confirm: true
      })
    });
    if (result.topicConfigured) {
      setOnboardMessage("Repository added. Notes appear in the graph after the next aggregator run.", "success");
    } else {
      setOnboardMessage(result.warning || "Manifest created, but the topic was not set. Add atp-rhizome in the repository settings.", "error");
    }
    onboardReview.hidden = true;
    onboardInspectForm.reset();
    inspectedRepository = null;
    await loadRepositories();
  } catch (error) {
    setOnboardMessage(error.message, "error");
    confirmOnboardButton.disabled = false;
  } finally {
    confirmOnboardButton.textContent = "Join ATP Rhizome";
  }
});

initialize();
