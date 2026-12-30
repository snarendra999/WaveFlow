# Evening Checklist — Publishing Weave on Indus Appstore (PhonePe)

> Everything on the **code, legal pages, manifest, listing copy, banner, and screenshots** side is already done and deployed to **`https://weave-app-three.vercel.app`**.  
> Complete these **4 quick steps** in the evening (~20–30 minutes total).

---

## Step 1 — Wrap Weave into an Android Package (`.aab` / `.apk`) via PWABuilder *(₹0, ~5 min)*

1. Open **`https://www.pwabuilder.com`** on your laptop.
2. Paste **`https://weave-app-three.vercel.app`** and click **Start**.
3. Check the score card (manifest, service worker, icons, offline are already configured) and click **Package for stores**.
4. Under **Android**, click **Generate Package** and set:
   - **Package ID:** `in.waveflow.weave` *(write this down — never change it later!)*
   - **App name:** `Weave`
   - **Launcher name:** `Weave`
   - **Display mode:** `Standalone`
   - **Signing key:** `Create new` (keep **Key Alias**, **Key Password**, and **Store Password** written safely offline!)
5. Download the `.zip` and **save the `.keystore` file + passwords permanently in Google Drive / USB backup** *(never commit it to GitHub!)*.
6. Inside the `.zip`, find:
   - **`app-release-signed.apk`** (or **`app-release-bundle.aab`**) — file you upload to Indus Appstore!
   - **`assetlinks.json`** (or the SHA-256 fingerprint text inside `signing-key-info.txt`) — **send that SHA-256 string (and final Package ID) to me**, and I will immediately publish `public/.well-known/assetlinks.json` to Vercel so the Chrome browser bar disappears inside the installed app!

---

## Step 2 — Create Your Indus Appstore Developer Account *(₹0 Year 1, ~10 min)*

1. Open the **PhonePe Appstore (Indus Appstore) Developer Console** (`https://developer.phonepeappstore.com/`).
2. Sign up using your **mobile number (OTP)** and **email**.
3. Choose **Individual** account type and complete the **KYC verification** as prompted.

---

## Step 3 — Upload App & Copy-Paste Listing Details *(~10 min)*

Use everything already prepared for you:

- **APK / AAB File:** Upload `app-release-signed.apk` or `app-release-bundle.aab` from Step 1.
- **Listing Copy (Title, Short Desc, Full Desc EN & TE, Reviewer Notes, Data Safety):** Copy directly from **`d:\WaveFlowGravity\docs\play-listing.md`**.
- **Images (upload directly from `d:\WaveFlowGravity\store-assets\`):**
  - App Icon: **`icon-512.png`** (`512 × 512`)
  - Banner / Feature Graphic: **`feature-graphic-1024x500.png`** (`1024 × 500`)
  - Screenshots: **`01-home-en.png`** through **`06-home-te.png`**
- **Mandatory Legal URLs (live right now!):**
  - **Privacy Policy:** `https://weave-app-three.vercel.app/privacy`
  - **Account / Data Deletion:** `https://weave-app-three.vercel.app/delete-account`
- **Support Email:** `narendrasaka948@gmail.com` *(can switch to a custom domain email later)*

---

## Step 4 — Submit & Wait for Review *(~24–72 hours)*

- Click **Submit for Review**.
- Once live, **share your SHA-256 fingerprint** so I can publish `/.well-known/assetlinks.json` (removes the browser address bar cleanly).
- Remember: **future bug fixes and screen changes deploy straight to Vercel and update every phone instantly** — you only re-upload a new `.apk`/`.aab` if you change the app icon, name, splash screen, or Android wrapper settings (using the **exact same keystore file!**).

---

## Bonus: Google Play Later (~₹2,500 one-time)
When you're ready for Google Play, you can reuse the **exact same `.aab`, keystore, `assetlinks.json`, icons, screenshots, `/privacy`, `/delete-account`, and `docs/play-listing.md`**.
