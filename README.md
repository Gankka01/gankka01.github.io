# Wonik Jang — academic website

Home and a web CV, adapted from [Keunhong Park's website](https://github.com/keunhong/keunhong.github.io).
The original typography and page structure are retained, with a cool background and selective royal-blue accents.

## Pages

- Home: `https://gankka01.github.io/`
- CV: `https://gankka01.github.io/cv/`
- Projects: [English](https://wonik.page/projects/) · [한국어](https://wonik.page/ko/projects/)

The site is published through GitHub Pages.

Home lists the papers in reverse chronological order. The CV groups them by publication type.
The portrait is cropped to a square by the page layout; the original image is preserved.
Each publication illustration sits in a white pixel frame with a royal-blue card behind it.
In side-by-side rows, the first line of the title aligns with the front card's top edge.
Hovering or tapping shifts only the back card from a 4px offset to 6px on each axis.
The cards stay still with reduced motion. The illustrations have no link action.
The research-interest paragraph wraps naturally and uses justified alignment.
The Home CV button opens the current PDF; the navigation CV link opens the web CV.
Email buttons copy the address and display a confirmation or a readable fallback.

## Editing content

| Content | File |
| --- | --- |
| Name, biography, email, links, portrait, update date | `_config.yml` |
| Papers, publication status, buttons, research images | `_data/publications.yml` |
| Author names and emphasis | `_data/authors.yml` |
| Education, research, projects, IP, awards, leadership | `_data/cv.yml` |
| Home and Projects card order, category, card photo and detail cover | `_data/projects.yml` |
| Model descriptions, links, downloads and galleries | `_data/suwon_stadium.yml`, `_data/hyundai_pangyo.yml`, `_data/galleria_gwanggyo.yml` |
| Shared model layout and bilingual labels | `_includes/model-project.html`, `_data/model_labels.yml` |
| Home layout | `index.html` |
| Web CV layout | `cv.html` |
| PDF CV | `assets/files/Wonik_Jang_CV.pdf` |
| Portrait and research images | `assets/images/` |
| Email-copy behavior | `assets/js/site.js` |
| Colors and spacing | `_tailwind.css` |
| Credit line | `_includes/footer.html` |

The modeling projects appear oldest first. Pair the English and Korean detail pages
with the same `page_id` and store the gallery in `assets/images/projects/<page_id>/`.
The 3:4 cards on Home and Projects link directly to the matching detail page.
Set `card_image` to choose a fixed, center-cropped photo for both lists.
If omitted, the card uses `image`, the landscape cover on the detail page.
Download links point to individual Drive files. Keep the source folders private.
The small [Cities: Skylines II](https://cdn2.steamgriddb.com/icon/ecf779950797b04af59fb80a6f81aa2c.png)
and [Drive](https://static.freepnglogo.com/images/all_img/google-drive-icon-2020-1f1c.png)
icons are served locally from `assets/icons/`.

Both languages read the same public Paradox subscriber and like counts from
`_data/paradox_stats.json`, keyed by the numeric mod ID in each project's URL.
At 11:12 KST an independent ChatGPT task updates `.github/mod-stats-request.txt`
with the Korean date and a `[daily-mods] YYYY-MM-DD` commit on main. The push
starts the Pages workflow. It reads both public project lists and detail pages
without loading analytics or images, then checks the English Paradox Mod Info
panel once per distinct ID. A new project with the same link and page format
is discovered automatically. Site visitors never query Paradox for statistics.

At 12:37 KST (03:37 UTC), a GitHub schedule checks for missing or failed
observations. Both paths skip IDs with a successful reading for that date.
If a lookup fails, the last verified pair remains on the site. A mismatch
between the live pages and saved counts also triggers a publish, even when
the CSV is complete. The deployment checks the public pages again afterwards.

[Daily CSV](_history/paradox_stats.csv) stores a row per KST date and mod,
including unchanged counts. It lives in the public repository outside the
generated site. The first observations were taken at 15:00 KST on 2026-12-29
([initial run](https://github.com/Gankka01/gankka01.github.io/actions/runs/52460792772)).
Daily requests and recovery checks add rows. A rerun can fill a failed observation
but keeps the first successful reading. `failed` means the check returned no
verified result. `missed` marks dates skipped between runs. Both have empty
counts, distinct from an observed zero. A history-only commit skips deployment
when the public pages already match.

To refresh manually, select **Refresh Paradox Mods counts** in the Pages workflow
on `main`. Normal pushes use the saved numbers unless the commit message includes
`[refresh-mods]`. Run `node --test .github/scripts/mod-stats.test.cjs` to check
the parser and fallback behavior offline.

Set `portrait` and `cv_pdf` in `_config.yml` to the corresponding image and PDF paths.
For each paper, set `image` and `image_alt` after adding an image under `assets/images/`.
Empty image fields display a placeholder.

The `accent_name` field colors only a paper's leading model name.
CV section headings color the first three letters through `_includes/section-title.html`,
with a thin rule continuing to the right of each heading, matching the PDF layout.
The main accent is `#2563EB` in `_tailwind.css`.

Add a verified `publication_url` when PatchMark receives a publication landing page.
Until then, the entry says "Accepted for publication" and shows only its Code link.
Set `show_on_home: false` to keep a paper on the CV alone.
Quote `sort_date` values in ISO format; the displayed `date` uses month and year.

## GitHub Pages

The repository uses the original Jekyll + Tailwind build workflow in
`.github/workflows/jekyll.yml`.

1. Review and merge the website branch into `main`.
2. In the repository's **Settings → Pages**, select **GitHub Actions** as the source.
3. If workflows are disabled for the fork, enable them in **Actions**.
4. When ready to build and publish, run **Deploy Jekyll with Tailwind** from `main`.
   Subsequent pushes to `main` will also trigger this workflow.

The build reads the site origin and base path from GitHub Pages settings and
overrides the fallback values in `_config.yml`. The web CV's website link,
canonical URLs, and Open Graph URLs therefore follow the configured domain.

To connect `wonik.page`, first register it under **Settings → Pages → Custom domain**.
At the DNS provider, point the apex (`@`) to the four GitHub Pages A records:
`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, and `185.199.111.153`.
Point the `www` CNAME to `gankka01.github.io`, replacing the default parking records.
After DNS checks and certificate provisioning finish, enable **Enforce HTTPS** and
run **Deploy Jekyll with Tailwind** again. `.page` requires HTTPS.
This custom Actions deployment does not use a repository `CNAME` file.
The original owner's analytics ID and personal content are not used.

## Attribution and license

Template adapted from **[Keunhong Park](https://github.com/keunhong/keunhong.github.io)**.
Thanks for sharing!

The original template is offered under **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)**.
This adaptation of the template is offered under the same license. See [LICENSE.md](LICENSE.md).

Changes made for this adaptation: replacement of personal and research content,
Home/CV navigation, shared publication data, selective blue accents, approved image assets,
PDF links, clipboard email buttons, upright CV dates, larger section headings and rules,
responsive CV date columns, accessibility labels, and removal of the original blog,
media files, custom domain, and analytics configuration.

Linked papers, software, photographs, trademarks, and third-party fonts or icons
retain their respective rights and licenses.
