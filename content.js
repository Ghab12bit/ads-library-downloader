// Ads Library Downloader content script.
// Read-only: it only reads ad cards already rendered on the page and asks the
// background worker to download their media. It never clicks or submits anything.
(() => {
  const ID_RE = /^Library ID:\s*(\d+)/;
  const MIN_MEDIA_PX = 120; // skips the advertiser's round profile picture

  function idNodes(root = document) {
    const out = [];
    const walker = document.createTreeWalker(root.body || root, NodeFilter.SHOW_ELEMENT);
    for (let el = walker.currentNode; el; el = walker.nextNode()) {
      if (el.childElementCount === 0 && ID_RE.test((el.textContent || "").trim())) out.push(el);
    }
    return out;
  }

  function countIds(el) {
    return ((el.innerText || "").match(/Library ID:/g) || []).length;
  }

  // Walk up from the "Library ID" line to the smallest container that holds the
  // ad creative but no other ad.
  function cardFor(idEl) {
    let el = idEl;
    for (let i = 0; i < 25 && el.parentElement; i++) {
      const up = el.parentElement;
      if (countIds(up) > 1) break;
      el = up;
      if (mediaIn(el).length) return el;
    }
    return el;
  }

  function mediaIn(card) {
    const urls = [];
    card.querySelectorAll("video").forEach((v) => {
      const src = v.currentSrc || v.src || v.querySelector("source")?.src;
      if (src && src.startsWith("http")) urls.push({ url: src, kind: "video" });
    });
    const name = advertiser(card);
    card.querySelectorAll("img").forEach((img) => {
      if (img.alt && img.alt.trim() === name) return; // the advertiser's profile picture
      const r = img.getBoundingClientRect();
      const shown = r.width || img.width || 0;
      const big = (shown || img.naturalWidth || 0) >= MIN_MEDIA_PX;
      if (big && img.src.startsWith("http") && !urls.some((u) => u.url === img.src)) {
        urls.push({ url: img.src, kind: "image" });
      }
    });
    return urls;
  }

  function landingUrl(card) {
    for (const a of card.querySelectorAll("a[href]")) {
      try {
        const u = new URL(a.href);
        if (u.hostname === "l.facebook.com" && u.searchParams.get("u")) return u.searchParams.get("u");
        if (!/facebook\.com$|fbcdn\.net$|instagram\.com$/.test(u.hostname)) return a.href;
      } catch {}
    }
    return "";
  }

  function advertiser(card) {
    for (const a of card.querySelectorAll("a[href]")) {
      const text = (a.innerText || "").trim();
      if (text && /^https:\/\/www\.facebook\.com\/[^/?]+\/?$/.test(a.href)) return text;
    }
    return "Unknown advertiser";
  }

  function readAd(idEl) {
    const card = cardFor(idEl);
    const lines = (card.innerText || "").split("\n").map((s) => s.trim()).filter(Boolean);
    const id = (idEl.textContent.match(ID_RE) || [])[1];
    const started = (lines.find((l) => l.startsWith("Started running on")) || "").replace("Started running on", "").trim();
    const s = lines.indexOf("Sponsored");
    let copy = "";
    if (s >= 0) {
      const body = [];
      for (const l of lines.slice(s + 1)) {
        if (/^[A-Z0-9.-]+\.[A-Z]{2,}$/.test(l)) break; // the footer starts with the landing domain in caps
        body.push(l);
      }
      copy = body.join("\n");
    }
    return { id, advertiser: advertiser(card), started, copy, landing: landingUrl(card), media: mediaIn(card), card };
  }

  function allAds() {
    const seen = new Set();
    return idNodes().map(readAd).filter((ad) => ad.id && !seen.has(ad.id) && seen.add(ad.id));
  }

  function send(ads, csv) {
    const payload = ads.map(({ card, ...rest }) => rest);
    return chrome.runtime.sendMessage({ type: "download", ads: payload, csv });
  }

  function addButton(idEl) {
    if (idEl.dataset.aldDone) return;
    idEl.dataset.aldDone = "1";
    const btn = document.createElement("button");
    btn.className = "ald-btn";
    btn.type = "button";
    btn.textContent = "Download";
    btn.addEventListener("click", async (e) => {
      e.preventDefault(); e.stopPropagation();
      const ad = readAd(idEl);
      if (!ad.media.length) { btn.textContent = "No media found"; return; }
      btn.disabled = true; btn.textContent = "Saving…";
      const res = await send([ad], false);
      btn.textContent = res?.ok ? `Saved ${res.files}` : "Failed";
      btn.disabled = false;
    });
    idEl.insertAdjacentElement("afterend", btn);
  }

  function scan() { idNodes().forEach(addButton); }

  let timer;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 400); })
    .observe(document.body, { childList: true, subtree: true });
  scan();

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type === "count") { reply({ ads: allAds().length }); return; }
    if (msg.type === "downloadAll") {
      const ads = allAds().filter((a) => a.media.length);
      send(ads, msg.csv).then((res) => reply({ ...res, ads: ads.length }));
      return true;
    }
  });
})();
