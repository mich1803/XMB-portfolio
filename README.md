# XMB Portfolio

A static, crossbar-style companion to [Michele Magrini’s academic portfolio](https://mich1803.github.io/academic-portfolio/).

## Run locally

Serve the repository root over HTTP so the page can fetch its content.

```bash
python -m http.server 8080
```

Open [localhost:8080](http://localhost:8080/). Use the arrow keys to navigate, Enter to open the selected item, or the on-screen controls on touch devices. Click a section icon to switch sections or click an entry to select and open it when it has a link.

## Refresh content from the academic portfolio

With Node.js 22.12 or later and the dependencies installed in the academic portfolio checkout, run:

```bash
node scripts/sync-portfolio.mjs ../academic-portfolio
```

Commit the updated `data/portfolio.json`. The script reads Markdown frontmatter, publication visibility, and active social links from Astro. It uses English translations where available and points to the canonical portfolio pages for full content. The published XMB site is static and needs no Node.js runtime.

Forks can edit `data/portfolio.json` directly. Each section takes an `id`, `title`, `icon`, an optional `active` flag, and an `items` array. Each item takes a `title` and can include an `image`, `subtext`, and `subtext2`. The item can link to an `enterUrl` or a `link` with `href` and `text`, or open a list of nested `items`. The browser loads `scss/main.css` directly.

## Deployment

GitHub Pages serves the root of `main` at [mich1803.github.io/XMB-portfolio](https://mich1803.github.io/XMB-portfolio/).

## Acknowledgments

Original inspiration and base implementation by [menonparik/xmb-on-web](https://github.com/menonparik/xmb-on-web). If you publish a derivative, please credit [mich1803](https://github.com/mich1803) and [menonparik](https://github.com/menonparik). PlayStation, PS3, and XMB are trademarks of Sony Interactive Entertainment or its affiliates.
