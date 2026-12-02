---
name: clone-website
description: Recreate a web page as clean, self-contained HTML/CSS (or a framework component) from a live URL. Captures the rendered DOM, assets, screenshots and design tokens with Playwright, rebuilds the page, then checks the result with a pixel diff. Use when the user asks to clone, replicate, mirror or rebuild a website or landing page they own or are allowed to reproduce.
argument-hint: <url> [output-dir] [--framework=html|react|next]
---

# Clone Website

Rebuild a page from a URL so it looks and behaves like the original, as
maintainable source code — not a scraped dump.

## 0. Scope check (always)

- Only clone sites the user owns, controls, or has permission to reproduce
  (their own site, a client's site, an open-source/template site, an internal
  tool). If that is unclear, ask once.
- Never reproduce login, checkout or payment flows that would collect real
  credentials or payment details, and never publish a clone that impersonates
  a real organization. For third-party sites, offer a *layout-inspired*
  rebuild with placeholder branding, text and images instead.

## 1. Capture

```bash
node .claude/skills/clone-website/scripts/capture.mjs <url> <out-dir>
```

Default `<out-dir>` is `clone-output/<hostname>`. It writes:

| File | Contents |
|---|---|
| `page.html` | Rendered DOM after JS ran (scripts stripped) |
| `screenshot-desktop.png` / `screenshot-mobile.png` | Full-page reference shots (1440px, 390px) |
| `tokens.json` | Colors, font families/sizes/weights, radii, shadows, spacing, ranked by frequency |
| `structure.json` | Outline of landmarks/sections with headings, text and link/button labels |
| `assets/` + `assets.json` | Downloaded CSS, images, fonts, SVGs with their original URLs |

If capture fails because the host is blocked by the network policy, say so and
ask the user for a screenshot or HTML file instead of guessing.

## 2. Analyze

Read, in this order: both screenshots (look at them), `structure.json`,
`tokens.json`, then only the parts of `page.html` you need. Write down:

- Section list top to bottom (nav, hero, features, …, footer).
- Layout of each section (grid/flex, columns, max-width, breakpoints).
- Design tokens to keep: top 6–10 colors, 1–2 font families, type scale,
  radius, shadow, spacing unit.
- Interactive behavior: menus, accordions, tabs, carousels, hover states.

## 3. Rebuild

- Default output: `<out-dir>/clone/index.html` + `styles.css` (+ `script.js`
  only if needed). Use `--framework` to emit React/Next components instead;
  follow the repo's existing stack if there is one.
- Put tokens in CSS custom properties on `:root`; no hard-coded colors deep in
  rules.
- Semantic HTML (`header`, `nav`, `main`, `section`, `footer`), real headings,
  alt text, visible focus styles.
- Responsive: match both captured widths; use flex/grid, not absolute
  positioning copied from computed styles.
- Reference local copies in `assets/` for images/fonts the user may reuse;
  otherwise use placeholders. Don't hot-link the original site.
- Don't paste the original minified CSS or framework class soup — rewrite it.

## 4. Verify

```bash
node .claude/skills/clone-website/scripts/compare.mjs <url-or-original.png> <out-dir>/clone/index.html <out-dir>/diff
```

Renders both at 1440px and 390px, writes side-by-side and diff images, and
prints the mismatch percentage per viewport. Look at the diff images, fix the
largest differences first, and repeat until each viewport is under ~10%
mismatch (dynamic content, fonts and photos make 0% unrealistic). Stop after
about 5 rounds and report what remains different.

## 5. Report

Tell the user: where the clone lives, how to open it, the final mismatch
numbers, what was simplified or left as placeholder, and any assets whose
licence they should check before reuse.
