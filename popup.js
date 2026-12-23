const $ = (id) => document.getElementById(id);
const setStatus = (t, k = "") => { $("status").textContent = t; $("status").className = "status " + k; };

(async () => {
  const { csv = true } = await chrome.storage.local.get("csv");
  $("csv").checked = csv;
  $("csv").onchange = (e) => chrome.storage.local.set({ csv: e.target.checked });

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith("https://www.facebook.com/ads/library")) {
    $("count").textContent = "Open facebook.com/ads/library to use this.";
    return;
  }
  try {
    const { ads } = await chrome.tabs.sendMessage(tab.id, { type: "count" });
    $("count").textContent = `${ads} ads loaded on this page`;
    $("all").disabled = !ads;
  } catch {
    $("count").textContent = "Reload the Ad Library page, then try again.";
    return;
  }
  $("all").onclick = async () => {
    $("all").disabled = true;
    setStatus("Downloading…");
    const res = await chrome.tabs.sendMessage(tab.id, { type: "downloadAll", csv: $("csv").checked });
    setStatus(res?.ok ? `Saved ${res.files} files from ${res.ads} ads.` : "Download failed: " + (res?.error || "unknown error"), res?.ok ? "ok" : "err");
    $("all").disabled = false;
  };
})();
