const $ = (id) => document.getElementById(id);
let monitors = [];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function render() {
  $("totalCount").textContent = monitors.length;
  $("upCount").textContent = monitors.filter((m) => m.status === "up").length;
  $("downCount").textContent = monitors.filter((m) => m.status !== "up").length;
  const measured = monitors.filter((m) => Number.isFinite(m.responseTimeMs));
  $("avgLatency").textContent = measured.length
    ? `${Math.round(measured.reduce((sum, m) => sum + m.responseTimeMs, 0) / measured.length)} ms`
    : "—";
  $("lastUpdated").textContent = `Updated ${new Date().toLocaleTimeString()}`;

  if (!monitors.length) {
    $("monitorList").innerHTML = '<div class="empty">No services yet. Add your first monitor below.</div>';
    return;
  }

  $("monitorList").innerHTML = monitors.map((m) => {
    const status = m.status === "up" ? "up" : m.status === "down" ? "down" : "";
    const label = m.status === "up" ? "OPERATIONAL" : m.status === "down" ? "DOWN" : "PENDING";
    return `<article class="monitor">
      <div class="monitor-main">
        <span class="status-dot ${status}"></span>
        <div><div class="monitor-name">${escapeHtml(m.name)}</div><div class="monitor-url">${escapeHtml(m.url)}</div></div>
      </div>
      <div class="monitor-meta">
        <div><div class="metric">${m.responseTimeMs == null ? "—" : `${m.responseTimeMs} ms`}</div><div class="metric-label">RESPONSE</div></div>
        <div><div class="metric">${m.uptimePercentage == null ? "—" : `${m.uptimePercentage}%`}</div><div class="metric-label">RECENT UPTIME</div></div>
        <span class="status-pill ${status}">${label}</span>
        <button class="delete-button" data-delete="${escapeHtml(m.id)}" aria-label="Delete ${escapeHtml(m.name)}" title="Delete monitor">×</button>
      </div>
    </article>`;
  }).join("");
}

async function loadMonitors() {
  try {
    const response = await fetch("/api/monitors");
    if (!response.ok) throw new Error("Could not load monitors.");
    monitors = await response.json();
    render();
  } catch (error) {
    $("monitorList").innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
  }
}

$("addForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = $("formMessage");
  message.className = "form-message";
  message.textContent = "Adding monitor…";
  try {
    const headers = { "Content-Type": "application/json" };
    const key = $("apiKeyInput").value.trim();
    if (key) headers["x-api-key"] = key;
    const response = await fetch("/api/monitors", {
      method: "POST",
      headers,
      body: JSON.stringify({ name: $("nameInput").value, url: $("urlInput").value })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not add monitor.");
    $("nameInput").value = "";
    $("urlInput").value = "";
    message.textContent = "Monitor added successfully.";
    await loadMonitors();
  } catch (error) {
    message.className = "form-message error";
    message.textContent = error.message;
  }
});

$("monitorList").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  if (!confirm("Delete this monitor and its history?")) return;
  try {
    const headers = {};
    const key = $("apiKeyInput").value.trim();
    if (key) headers["x-api-key"] = key;
    const response = await fetch(`/api/monitors/${encodeURIComponent(button.dataset.delete)}`, { method: "DELETE", headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not delete monitor.");
    await loadMonitors();
  } catch (error) {
    $("formMessage").className = "form-message error";
    $("formMessage").textContent = error.message;
  }
});

$("refreshButton").addEventListener("click", loadMonitors);
loadMonitors();
setInterval(loadMonitors, 15000);
