# Lim Zong Xin

Static portfolio published with GitHub Pages from the repository root: https://lzx932001.github.io/personal/

Posts are Markdown files in `posts/`. The site stays static: the browser loads `posts/index.json` and the Markdown file, then renders a small safe subset of Markdown. There is no public form and no database.

## How to add a post

1. Create `posts/your-title.md`. The filename is the address of the post. Use lowercase letters, numbers, and hyphens only, for example `posts/shipping-notes.md`.
2. Start the file with this front matter, then write the note in Markdown:

```markdown
---
title: Shipping notes
date: 2026-12-07
summary: One sentence shown on the list. Optional.
tags:
  - notes
---

The post body goes here.
```

`title` and `date` (`YYYY-MM-DD`) are required. `summary` and `tags` are optional.

3. Commit the file and push it to `main`.
4. Wait about a minute. The site rebuilds `posts/index.json` from the Markdown files and publishes the post. It shows up at https://lzx932001.github.io/personal/blog.html, newest first.

You do not edit `posts/index.json` by hand.

**One-time Pages setting.** In the repository on GitHub, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**. The workflow in `.github/workflows/pages.yml` then publishes the site, including any new post, without a second commit. No new secrets are required.

Until that source is switched, the existing branch deploy still publishes files committed on `main`. Run `node scripts/build-posts-index.mjs` and commit `posts/index.json` together with the new Markdown file so the list includes it. A `.nojekyll` file keeps that branch deploy from running the Markdown through Jekyll.
