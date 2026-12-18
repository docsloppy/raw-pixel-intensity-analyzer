# Publish RAW Pixel Intensity Analyzer at raw.fizxtchr.com

This guide uses **GitHub Pages** for hosting and a custom **subdomain** to leave the existing `fizxtchr.com` website untouched. The app is entirely static: you don't need PHP, a server, a database, or a paid host.

## Part 1 — Put the project on GitHub

1. Download and unzip `RAW_Pixel_Intensity_Analyzer_v0.2_GitHub_Pages.zip`. Open the `raw_pixel_analyzer` folder inside it. You should see `package.json`, `index.html`, `src`, and `.github`.
2. Visit [GitHub](https://github.com/new) while signed in and create a repository named **`raw-pixel-intensity-analyzer`**, set it to **Public** (typical free GitHub Pages setup), and add a README if you'd like.
3. Open [GitHub Desktop](https://desktop.github.com/). Choose **File → Clone repository**, find the repository you just made, and clone it to your computer.
4. Open the cloned repository folder in File Explorer. Copy **all the contents inside** `raw_pixel_analyzer` into this cloned folder. The important check: `package.json` and `index.html` must be immediately inside the repository folder — not inside a second nested folder.
5. In your repository on GitHub.com, open **Settings → Pages** and select **GitHub Actions** from the **Source** dropdown in **Build and deployment**.
6. Return to GitHub Desktop, write a commit summary such as `Deploy RAW Pixel Intensity Analyzer v0.2`, click **Commit to main**, then **Push origin**.
7. On GitHub.com, select the repository's **Actions** tab. The included `Build and deploy RAW Pixel Intensity Analyzer` workflow will install the dependencies, run its tests, build the static files, and publish them.
8. Once the workflow has succeeded, first check the default URL:

   `https://YOUR-GITHUB-USERNAME.github.io/raw-pixel-intensity-analyzer/`

   Substitute your **actual GitHub username**. If the repo has a different name, the default path reflects that name.

> **No command line needed for hosting.** GitHub Actions handles `npm install` and `npm run build`. If you prefer to check changes locally, run `npm.cmd install` and `npm.cmd run dev` inside the project folder.

## Part 2 — Connect your `fizxtchr.com` subdomain

Do this **after** you verify the default URL works.

1. On GitHub.com, open the repository's **Settings → Pages**.
2. In **Custom domain**, enter **`raw.fizxtchr.com`** (no `https://`, no slash). Click **Save**.
3. Open the DNS dashboard for **`fizxtchr.com`**. If your DNS is managed by Cloudflare, choose your domain → **DNS → Records → Add record**.
4. Create this DNS record:

   | Field | Value |
   |---|---|
   | Type | `CNAME` |
   | Name / Host | `raw` |
   | Target / Content | `YOUR-GITHUB-USERNAME.github.io` |
   | TTL | Auto / default |
   | Cloudflare Proxy status | **DNS only** (gray cloud) initially |

   The target must be your GitHub username followed by `.github.io` **without the repository name**. Do not set it to `fizxtchr.com` or to a GitHub Pages `*.pages.github.io` hostname.

5. Back in **GitHub Settings → Pages**, verify the DNS/custom domain status. When available, select **Enforce HTTPS**.
6. Open **`https://raw.fizxtchr.com/`**, select the student's `1-25_T01.ARW` file, and verify that the image preview and RAW intensity readings appear.

> You do **not** need a `CNAME` file in the repository because this project deploys through **GitHub Actions**. GitHub documents that `CNAME` files are ignored for custom Actions publishing. The custom domain is set in **Settings → Pages** instead.

### Notes and troubleshooting

- Changing `raw` DNS only affects `raw.fizxtchr.com`, not the existing `fizxtchr.com` root website. If a record already exists for `raw`, inspect it before replacing it; choose another subdomain if needed.
- If GitHub displays an HTTPS warning, keep the Cloudflare CNAME on **DNS only** while setting up and check the GitHub Pages DNS status. Certificate issuance and DNS changes can take time.
- If the website loads at the default GitHub URL but not your subdomain, the likely issue is a custom-domain or DNS configuration, not the measurement app.
- If the home page loads but the decoder fails, inspect the browser developer console (F12) and verify that `.wasm` and Worker `.js` assets are being served successfully.
- **Do not upload the student's `.ARW` photo to the GitHub repository.** Only the app source goes on GitHub. Students pick local files at runtime, and those files never leave their computers.
- The repository should contain `.github/workflows/deploy.yml` — if missing, GitHub has no automatic deployment instructions.

## Part 3 — Share with students / optional Google Sites embed

Share **`https://raw.fizxtchr.com/`** with students. A direct URL is best for large RAW files; if desired you can also use **Google Sites → Insert → Embed → By URL** to place the hosted tool on your existing Google Site. Test the embed because iframe policies and space constraints may affect user experience.

## Authoritative documentation

- [GitHub: publishing via GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [GitHub: custom domains for Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
- [Vite: deployment to GitHub Pages](https://vite.dev/guide/static-deploy)
- [Cloudflare: create a subdomain DNS record](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-subdomain/)
