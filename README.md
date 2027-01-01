<p align="center">
  <img src="docs/banner.svg" alt="Quantum Cyber Security: post-quantum cryptography migration planner" width="100%">
</p>

<p align="center">
  <b><a href="https://domainlord-tf.github.io/quantum-cyber-security/">Live demo</a></b> ·
  <b><a href="#-screenshots">Screenshots</a></b> ·
  <b><a href="#-run-it">Run it</a></b> ·
  <b><a href="#-where-your-data-lives">Your data</a></b> ·
  <b><a href="#-reference-built-in">Reference</a></b> ·
  <b><a href="#-honest-limits">Honest limits</a></b> ·
  <b><a href="#-license">License</a></b>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-d9a92c?style=for-the-badge&labelColor=0a0a0b"></a>
  <img alt="Runs in your browser" src="https://img.shields.io/badge/runs-in%20your%20browser-d9a92c?style=for-the-badge&labelColor=0a0a0b">
  <img alt="NIST FIPS 203 / 204 / 205" src="https://img.shields.io/badge/NIST-FIPS%20203%20%C2%B7%20204%20%C2%B7%20205-dc2626?style=for-the-badge&labelColor=0a0a0b">
  <img alt="CNSA 2.0" src="https://img.shields.io/badge/CNSA-2.0-dc2626?style=for-the-badge&labelColor=0a0a0b">
  <img alt="Built with Bun" src="https://img.shields.io/badge/built%20with-Bun-a3a099?style=for-the-badge&labelColor=0a0a0b">
  <img alt="TypeScript 5.6" src="https://img.shields.io/badge/TypeScript-5.6-a3a099?style=for-the-badge&labelColor=0a0a0b">
</p>

<h3 align="center">Inventory · Assess · Migrate</h3>

<p align="center"><i>Find the cryptography a quantum computer would break, rate the risk, and work a phased plan to NIST post-quantum standards.</i></p>

<p align="center"><b>▶ <a href="https://domainlord-tf.github.io/quantum-cyber-security/">Try it in your browser</a></b> — no install, nothing uploaded.</p>

<p align="center">
  <a href="docs/screenshots/hero.png"><img src="docs/screenshots/hero.png" alt="Quantum Cyber Security readiness dashboard with sample data loaded" width="100%"></a>
</p>

A quantum-safe cryptography migration planner: inventory your cryptographic assets, see which ones a cryptographically relevant quantum computer puts at risk, and work a phased plan to move them to NIST post-quantum standards — before "harvest now, decrypt later" becomes your problem.

<img src="docs/divider.svg" width="100%" alt="">

## 🛡️ What it does

- **Readiness dashboard** — sidebar-navigated operations view with stat cards (assets inventoried, quantum-exposed assets, critical risk count, roadmap progress with gauge), a risk-distribution donut, and recommended next steps drawn from your highest-risk assets.
- **Cryptographic asset inventory** — a full table with search and filters (risk, algorithm, status, data type). Each asset gets a computed quantum-risk rating (Shor/Grover-based, weighted by data sensitivity and how many years the data must stay secret) and a NIST-aligned migration recommendation, with status tracking, edit, and delete.
- **Five-phase migration roadmap** — Discover → Assess → Pilot → Migrate → Decommission, presented as a progress timeline (completed phases checked, current phase highlighted, future phases locked) with an 18-step persistent checklist and a long-term outlook timeline keyed to CNSA 2.0 milestone years through 2035.
- **Quantum Algorithms lab** — Shor, Grover, BB84 quantum key distribution, quantum random number generation, QAOA, and VQE in a card grid: what each one does, what it breaks or protects, its key stats, and how to try it in Qiskit on the Aer simulator. No IBM Quantum account and no real quantum hardware required.
- **Mosca's inequality calculator** — interactive check of shelf-life + migration time against the threat timeline.
- **Reports** — an executive risk summary (counts by risk level and migration status), a harvest-now-decrypt-later panel listing every unmigrated critical/high-risk asset whose data must stay secret 10+ years, and a migration progress report — all computed live from your inventory, with downloads: a formatted markdown report, inventory CSV, and a CycloneDX-style crypto bill of materials (CBOM).
- **Sample data** — one click loads 10 fictional sample assets so you can explore risk scoring, filtering, charts, reports and exports; clearing sample data never touches real entries.

The interface is a red/black/grey/gold design that runs on phone and desktop.

<img src="docs/divider.svg" width="100%" alt="">

## 📸 Screenshots

Taken from the app in this repository with the fictional sample inventory loaded.

### Inventory & risk

| | | |
|:---:|:---:|:---:|
| [![Asset inventory](docs/screenshots/inventory.png)](docs/screenshots/inventory.png)<br>**Asset inventory**<br>Every asset rated for quantum risk, with its migration target and status. | [![Risk overview](docs/screenshots/risk-overview.png)](docs/screenshots/risk-overview.png)<br>**Risk at a glance**<br>Roadmap phase, risk distribution and the next three assets to fix. | [![Add an asset](docs/screenshots/add-asset.png)](docs/screenshots/add-asset.png)<br>**Add an asset**<br>Algorithm, purpose, sensitivity and how long the data must stay secret. |

### Plan & track

| | | |
|:---:|:---:|:---:|
| [![Migration roadmap](docs/screenshots/roadmap.png)](docs/screenshots/roadmap.png)<br>**Migration roadmap**<br>Five phases with an 18-step checklist that remembers your progress. | [![Status and Mosca calculator](docs/screenshots/analytics-mosca.png)](docs/screenshots/analytics-mosca.png)<br>**Status & Mosca's inequality**<br>Migration status chart beside an interactive X + Y > Z check. | [![Reports](docs/screenshots/reports.png)](docs/screenshots/reports.png)<br>**Reports**<br>Executive summary, harvest-now-decrypt-later exposure and downloads. |

### Learn & reference

| | | |
|:---:|:---:|:---:|
| [![Quantum algorithms lab](docs/screenshots/algorithms.png)](docs/screenshots/algorithms.png)<br>**Quantum algorithms lab**<br>Shor, Grover, BB84, QRNG, QAOA and VQE, simulator first. | [![Standards and deadlines](docs/screenshots/compliance.png)](docs/screenshots/compliance.png)<br>**Standards & deadlines**<br>FIPS 203/204/205, what breaks and what holds, and the CNSA 2.0 timeline. | |

### On a phone

| | | |
|:---:|:---:|:---:|
| [![Phone overview](docs/screenshots/phone-overview.png)](docs/screenshots/phone-overview.png)<br>**Overview** | [![Phone inventory](docs/screenshots/phone-inventory.png)](docs/screenshots/phone-inventory.png)<br>**Inventory** | [![Phone reports](docs/screenshots/phone-reports.png)](docs/screenshots/phone-reports.png)<br>**Reports** |

<img src="docs/divider.svg" width="100%" alt="">

## 🚀 Run it

This repository is the complete tool as a standalone static web app — no
server, no account, no build-time secrets:

```sh
bun install
bun run build        # produces client/dist/
```

Serve `client/dist/` with any static file server (for example
`bunx serve client/dist`, or upload the folder to GitHub Pages) and open it
in a browser. A prebuilt copy of `client/dist/` is included in the repo, so
you can also just serve that folder as-is. `bun run typecheck` verifies the
TypeScript.

## 🌍 Live demo

Every push to `main` is built, checked in a real browser, and, if all checks
pass, published to GitHub Pages at
<https://domainlord-tf.github.io/quantum-cyber-security/>. The demo is the same static
page as the build: everything still runs in your browser, and your inventory
stays in that browser's storage.

To run the same browser checks yourself:

```sh
bun install
bun run build
bun tests/serve.mjs 8765 &
node tests/browser-test.mjs
```

## 💾 Where your data lives

The inventory and the roadmap checklist are
stored in your browser's `localStorage` on the device you use — nothing is
sent anywhere and there is no sync. Clearing the browser's site data for
the page clears the inventory, so use the CSV, CBOM, or markdown-report
downloads for anything you need to keep, move, or share. (The tool also
runs as a hosted Muse Space, where the same records are stored
server-side instead; the fields, risk scoring, and behaviour are
identical.)

## 📚 Reference built in

- NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA), plus FIPS 206 and HQC status
- A "what breaks / what holds" table for classical algorithms under quantum attack
- The NSA CNSA 2.0 transition timeline, with key dates out to 2035

## 🗺️ Roadmap (planned, not yet built)

- Scanner / config import for automatic asset discovery
- Vendor and product migration-status tracker
- Policy and compliance checks against CNSA 2.0 dates

## 🧪 Status

A browser QA pass on 2026-12-30 checked the dashboard, inventory, filters,
roadmap checklist, Mosca calculator, reports and all three downloads at
desktop and phone widths. It fixed CSV exports so cells beginning with `=`,
`+`, `-` or `@` can't run as spreadsheet formulas, and fixed sections that
were wider than a phone screen.

## 🔎 Honest limits

- Risk ratings are planning aids based on published algorithm behaviour, not a certification or a penetration test.
- Today's quantum computers cannot break RSA or ECC; the planner exists because migration takes years and harvested ciphertext keeps.
- The algorithms lab is educational and simulator-first.

## 📄 License

MIT. See [LICENSE](LICENSE). Third-party packages and fonts are listed in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
