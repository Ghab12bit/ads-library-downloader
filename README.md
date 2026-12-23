# Ads Library Downloader

Download ad creatives from the [Meta Ad Library](https://www.facebook.com/ads/library/) for swipe files and competitor research.

## Install
1. Download or clone this repo.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose this folder.

## Use
- Every ad gets a **Download** button under its Library ID. It saves that ad's images and video.
- The toolbar popup's **Download all visible ads** saves every ad loaded on the page. Scroll first to load more.
- Optional CSV with Library ID, advertiser, start date, ad copy and landing page.

Files are saved to `Downloads/AdsLibrary/<advertiser>/<advertiser>_<libraryID>_<n>.<ext>`.

## Notes
- Read-only: it only reads ads already shown on the page. It never clicks, logs in or sends data anywhere.
- Meta changes the Ad Library's page layout from time to time; if buttons stop appearing, the card detection in `content.js` needs an update.

MIT License.
