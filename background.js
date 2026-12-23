// Downloads ad media into Downloads/AdsLibrary/<advertiser>/ and optionally a CSV.
const clean = (s) => (s || "unknown").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) || "unknown";

function extOf(url, kind) {
  const m = new URL(url).pathname.match(/\.(jpe?g|png|webp|gif|mp4|mov|webm)$/i);
  return m ? m[1].toLowerCase() : kind === "video" ? "mp4" : "jpg";
}

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

async function downloadAds(ads, wantCsv) {
  let files = 0;
  for (const ad of ads) {
    const who = clean(ad.advertiser);
    for (const [i, m] of ad.media.entries()) {
      await chrome.downloads.download({
        url: m.url,
        filename: `AdsLibrary/${who}/${who}_${ad.id}_${i + 1}.${extOf(m.url, m.kind)}`,
        conflictAction: "uniquify",
        saveAs: false
      });
      files++;
    }
  }
  if (wantCsv && ads.length) {
    const rows = [["Library ID", "Advertiser", "Started running", "Ad copy", "Landing page", "Media files"]]
      .concat(ads.map((a) => [a.id, a.advertiser, a.started, a.copy, a.landing, a.media.length]));
    const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const day = new Date().toISOString().slice(0, 10);
    await chrome.downloads.download({
      url: "data:text/csv;charset=utf-8," + encodeURIComponent(csv),
      filename: `AdsLibrary/ads_${day}.csv`,
      conflictAction: "uniquify",
      saveAs: false
    });
    files++;
  }
  return files;
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type !== "download") return;
  downloadAds(msg.ads || [], !!msg.csv)
    .then((files) => reply({ ok: true, files }))
    .catch((e) => reply({ ok: false, error: e.message }));
  return true;
});
