const API_BASE = (window.TRUVELIX_API_BASE || `http://${window.location.hostname || "127.0.0.1"}:8000`).replace(/\/+$/, "");
const HISTORY_KEY = "truvelix_history_v1";
const $ = (id) => document.getElementById(id);

const newsText = $("newsText");
const form = $("analysisForm");
const submitButton = $("submitButton");
const formError = $("formError");
const results = $("results");
const loadingPanel = $("loadingPanel");
const reportContent = $("reportContent");
let currentReport = null;
let toastTimer;

$("year").textContent = new Date().getFullYear();
$("charCount").textContent = `0 / ${newsText.maxLength}`;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function goToAnalysis() {
  $("analyze").scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => newsText.focus({ preventScroll: true }), 350);
}
document.querySelectorAll("[data-go-analyze]").forEach(btn => btn.addEventListener("click", goToAnalysis));

newsText.addEventListener("input", () => $("charCount").textContent = `${newsText.value.length.toLocaleString()} / ${newsText.maxLength.toLocaleString()}`);
$("clearText").addEventListener("click", () => { newsText.value = ""; newsText.dispatchEvent(new Event("input")); newsText.focus(); });

function showError(message) { formError.textContent = message; formError.hidden = false; }
function hideError() { formError.hidden = true; formError.textContent = ""; }

function setLoading(loading, message = "Preparing your investigation…") {
  loadingPanel.classList.toggle("hidden", !loading);
  reportContent.classList.toggle("hidden", loading);
  submitButton.disabled = loading;
  submitButton.textContent = loading ? "Analysing…" : "Analyse Content →";
  $("loadingMessage").textContent = message;
}

function safeText(value, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}
function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}

function demoAnalysis(content) {
  const firstLine = content.trim().split(/\n/)[0].slice(0, 180);
  return {
    assessment: "Insufficient evidence",
    summary: "This is a demonstration report. No live verification result is being claimed. Connect the backend and fact-checking services to search real sources for this content.",
    explanation: "A reliable assessment requires checking the exact claim against relevant, traceable evidence. This demo has not independently verified the submitted statement. Review original sources and the date and context of any matching fact-check.",
    claims: [{
      claim: firstLine || "Submitted news claim",
      status: "Not independently verified",
      explanation: "Demo mode does not perform a real source lookup. Treat this claim as unverified until relevant evidence is collected and reviewed."
    }],
    sources: [],
    limitations: [
      "This report was generated in demo mode; no live fact-check lookup was completed.",
      "The absence of a fact-check does not mean a claim is false.",
      "AI-assisted analysis can be incomplete or incorrect."
    ],
    createdAt: new Date().toISOString(),
    sourceType: "text",
    demo: true
  };
}

async function requestAnalysis(content) {
  const payload = {
    content,
    source_type: "text",
    depth: $("depth").value,
    related_news: $("relatedNews").checked
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 150000);
  try {
    const response = await fetch(`${API_BASE}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!response.ok) {
      let detail = "The analysis service could not complete the request.";
      try { const data = await response.json(); detail = data.detail || detail; } catch {}
      const error = new Error(detail);
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideError();
  const content = newsText.value.trim();
  if (!content) {
    showError("Please paste a headline, claim, or article text first.");
    newsText.focus();
    return;
  }
  if (content.length < 8) {
    showError("Add a little more context so the claim can be investigated.");
    newsText.focus();
    return;
  }

  results.classList.remove("hidden");
  results.scrollIntoView({ behavior: "smooth", block: "start" });
  reportContent.classList.add("hidden");
  setLoading(true, "Identifying claims and searching available sources…");
  const originalButton = submitButton.innerHTML;
  submitButton.disabled = true;

  let report;
  try {
    report = await requestAnalysis(content);
  } catch (error) {
    if (error.status) {
      setLoading(false);
      results.classList.add("hidden");
      submitButton.disabled = false;
      submitButton.innerHTML = originalButton;
      showError(`The analysis service returned an error (${error.status}): ${error.message}`);
      return;
    }

    report = demoAnalysis(content);
    report.demoReason = error.name === "AbortError"
      ? "The backend request timed out."
      : `Could not connect to the backend at ${API_BASE}. Start the backend and try again.`;
  }
  currentReport = { ...report, inputPreview: content.slice(0, 500) };
  renderReport(currentReport);
  saveHistory(currentReport);
  setLoading(false);
  submitButton.disabled = false;
  submitButton.innerHTML = originalButton;
  reportContent.classList.remove("hidden");
  results.scrollIntoView({ behavior: "smooth", block: "start" });
});

function renderReport(report) {
  $("assessmentTitle").textContent = safeText(report.assessment, "Insufficient evidence");
  $("assessmentSummary").textContent = safeText(report.summary, "No summary was returned.");
  $("explanationText").textContent = safeText(report.explanation, "Review the linked evidence and source context before reaching a conclusion.");
  $("demoFlag").classList.toggle("hidden", !report.demo);
  $("resultMeta").textContent = `${report.sourceType === "url" ? "URL submission" : "Text submission"} · ${new Date(report.createdAt || Date.now()).toLocaleString()}`;

  const claims = Array.isArray(report.claims) ? report.claims : [];
  $("claimCount").textContent = `${claims.length} ${claims.length === 1 ? "claim" : "claims"}`;
  $("claimsList").replaceChildren();
  if (!claims.length) {
    $("claimsList").appendChild(emptyMessage("No specific claims were returned. Try submitting the key factual statement directly."));
  } else {
    claims.forEach((item, index) => {
      const details = document.createElement("details");
      details.className = "claim-card";
      if (index === 0) details.open = true;
      const summary = document.createElement("summary");
      summary.textContent = safeText(item.claim, `Claim ${index + 1}`);
      const status = document.createElement("span");
      status.className = "status-label";
      status.textContent = safeText(item.status, "Evidence not assessed");
      const explanation = document.createElement("p");
      explanation.textContent = safeText(item.explanation, "No explanation was provided.");
      details.append(summary, status, explanation);
      $("claimsList").appendChild(details);
    });
  }

  const sources = Array.isArray(report.sources) ? report.sources : [];
  $("sourceCount").textContent = `${sources.length} ${sources.length === 1 ? "source" : "sources"}`;
  $("sourcesList").replaceChildren();
  if (!sources.length) {
    $("sourcesList").appendChild(emptyMessage("No source links were returned. Try again when the fact-check service is available, or review the claim manually."));
  } else {
    sources.forEach((item) => {
      const card = document.createElement("article");
      card.className = "source-card";
      const bullet = document.createElement("div");
      bullet.className = "source-bullet";
      bullet.textContent = "↗";
      const body = document.createElement("div");
      const title = document.createElement("h4");
      title.textContent = safeText(item.title, "Untitled source");
      const meta = document.createElement("p");
      meta.className = "source-meta";
      meta.textContent = [safeText(item.publisher, "Publisher not specified"), safeText(item.date, "")].filter(Boolean).join(" · ");
      body.append(title, meta);
      if (item.snippet) {
        const snippet = document.createElement("p");
        snippet.textContent = item.snippet;
        body.appendChild(snippet);
      }
      const url = safeUrl(item.url || "");
      if (url) {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Open original source ↗";
        body.appendChild(link);
      }
      card.append(bullet, body);
      $("sourcesList").appendChild(card);
    });
  }

  $("limitationsList").replaceChildren();
  const limitations = Array.isArray(report.limitations) ? report.limitations : [];
  (limitations.length ? limitations : ["Sources may be incomplete or disagree.", "New information may change the assessment."]).forEach(item => {
    const li = document.createElement("li");
    li.textContent = item;
    $("limitationsList").appendChild(li);
  });
  if (report.demoReason) {
    const li = document.createElement("li");
    li.textContent = `${report.demoReason} Showing a clearly labelled demo report instead.`;
    $("limitationsList").appendChild(li);
  }
}

function emptyMessage(message) {
  const p = document.createElement("p");
  p.className = "muted";
  p.textContent = message;
  p.style.padding = "8px 0";
  return p;
}

function readHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function saveHistory(report) {
  const history = readHistory();
  const item = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title: safeText(report.inputPreview, "News analysis").split("\n")[0].slice(0, 130),
    assessment: safeText(report.assessment, "Insufficient evidence"),
    createdAt: report.createdAt || new Date().toISOString(),
    report
  };
  history.unshift(item);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 20))); } catch {}
  renderHistory();
}
function renderHistory() {
  const history = readHistory();
  const list = $("historyList");
  list.replaceChildren();
  $("historyEmpty").classList.toggle("hidden", history.length > 0);
  history.forEach(item => {
    const row = document.createElement("article");
    row.className = "history-item";
    const icon = document.createElement("div");
    icon.className = "history-icon";
    icon.textContent = "▤";
    const info = document.createElement("div");
    info.className = "history-info";
    const title = document.createElement("strong");
    title.textContent = item.title || "News analysis";
    const meta = document.createElement("small");
    meta.textContent = `${item.assessment || "Assessment unavailable"} · ${new Date(item.createdAt).toLocaleString()}`;
    info.append(title, meta);
    const open = document.createElement("button");
    open.textContent = "Open report";
    open.addEventListener("click", () => {
      currentReport = item.report;
      results.classList.remove("hidden");
      renderReport(currentReport);
      reportContent.classList.remove("hidden");
      loadingPanel.classList.add("hidden");
      results.scrollIntoView({ behavior: "smooth" });
    });
    row.append(icon, info, open);
    list.appendChild(row);
  });
}
$("clearHistory").addEventListener("click", () => {
  const history = readHistory();
  if (!history.length) { toast("History is already empty."); return; }
  if (!confirm("Clear all locally saved Truvelix AI history from this browser?")) return;
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  toast("Local history cleared.");
});
$("copyReport").addEventListener("click", async () => {
  if (!currentReport) return;
  const text = [
    "TRUVELIX AI — INVESTIGATION REPORT",
    `Assessment: ${currentReport.assessment || "Insufficient evidence"}`,
    `Summary: ${currentReport.summary || ""}`,
    "",
    "Claims:",
    ...(currentReport.claims || []).map(c => `- ${c.claim} [${c.status || "Unassessed"}]: ${c.explanation || ""}`),
    "",
    "Sources:",
    ...(currentReport.sources || []).map(s => `- ${s.title || "Source"} — ${s.url || ""}`),
    "",
    "Limitations:",
    ...(currentReport.limitations || []).map(x => `- ${x}`),
    "",
    "AI-assisted analysis can be incorrect or incomplete. Review original sources."
  ].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    toast("Report copied to clipboard.");
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    toast(ok ? "Report copied to clipboard." : "Unable to copy. Please select the report text manually.");
  }
});

$("menuToggle").addEventListener("click", () => {
  const open = $("nav").classList.toggle("open");
  $("menuToggle").setAttribute("aria-expanded", String(open));
  $("menuToggle").setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
});
document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => {
  $("nav").classList.remove("open");
  $("menuToggle").setAttribute("aria-expanded", "false");
}));
renderHistory();
