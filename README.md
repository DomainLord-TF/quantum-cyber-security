# Quantum Cyber Security

A quantum-safe cryptography migration planner: inventory your cryptographic assets, see which ones a cryptographically relevant quantum computer puts at risk, and work a phased plan to move them to NIST post-quantum standards — before "harvest now, decrypt later" becomes your problem.

![Quantum processor](images/quantum-processor.webp)

## What it does

- **Readiness dashboard** — sidebar-navigated operations view with stat cards (assets inventoried, quantum-exposed assets, critical risk count, roadmap progress with gauge), a risk-distribution donut, and recommended next steps drawn from your highest-risk assets.
- **Cryptographic asset inventory** — a full table with search and filters (risk, algorithm, status, data type). Each asset gets a computed quantum-risk rating (Shor/Grover-based, weighted by data sensitivity and how many years the data must stay secret) and a NIST-aligned migration recommendation, with status tracking, edit, and delete.
- **Five-phase migration roadmap** — Discover → Assess → Pilot → Migrate → Decommission, presented as a progress timeline (completed phases checked, current phase highlighted, future phases locked) with an 18-step persistent checklist and a long-term outlook timeline keyed to CNSA 2.0 milestone years through 2035.
- **Quantum Algorithms lab** — Shor, Grover, BB84 quantum key distribution, quantum random number generation, QAOA, and VQE in a card grid: what each one does, what it breaks or protects, its key stats, and how to try it in Qiskit on the Aer simulator. No IBM Quantum account and no real quantum hardware required.
- **Mosca's inequality calculator** — interactive check of shelf-life + migration time against the threat timeline.
- **Reports** — an executive risk summary (counts by risk level and migration status), a harvest-now-decrypt-later panel listing every unmigrated critical/high-risk asset whose data must stay secret 10+ years, and a migration progress report — all computed live from your inventory, with downloads: a formatted markdown report, inventory CSV, and a CycloneDX-style crypto bill of materials (CBOM).
- **Sample data** — one click loads 10 fictional sample assets so you can explore risk scoring, filtering, charts, reports and exports; clearing sample data never touches real entries.

The interface is a red/black/grey/gold design that runs on phone and desktop.

## Run it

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

**Where your data lives:** the inventory and the roadmap checklist are
stored in your browser's `localStorage` on the device you use — nothing is
sent anywhere and there is no sync. Clearing the browser's site data for
the page clears the inventory, so use the CSV, CBOM, or markdown-report
downloads for anything you need to keep, move, or share. (The tool also
runs as a hosted Muse Space, where the same records are stored
server-side instead; the fields, risk scoring, and behaviour are
identical.)

![Encrypted data in motion](images/encrypted-fibers.webp)

## Reference built in

- NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA), plus FIPS 206 and HQC status
- A "what breaks / what holds" table for classical algorithms under quantum attack
- The NSA CNSA 2.0 transition timeline, with key dates out to 2035

![Entangled photons](images/entangled-photons.webp)

## Roadmap (planned, not yet built)

- Scanner / config import for automatic asset discovery
- Vendor and product migration-status tracker
- Policy and compliance checks against CNSA 2.0 dates

## Honest limits

- Risk ratings are planning aids based on published algorithm behaviour, not a certification or a penetration test.
- Today's quantum computers cannot break RSA or ECC; the planner exists because migration takes years and harvested ciphertext keeps.
- The algorithms lab is educational and simulator-first.

## License

See `LICENSE` in this repository.
