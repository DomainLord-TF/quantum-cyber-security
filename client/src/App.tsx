import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { store, type Asset, type PlannerState, type Status } from "./store";
import { Atom, BadgeCheck, BarChart3, Bell, Check, ChevronDown, ChevronRight, Database, DatabaseBackup, Download, FileSignature, FileText, Globe, KeyRound, LayoutGrid, LifeBuoy, List, Lock, Map as MapIcon, Network, Plus, Radar, RefreshCw, Search, Settings, Shield, ShieldAlert, SlidersHorizontal, Sparkles, SquareTerminal, Waves } from "lucide-react";

type State = PlannerState;

// ---------------------------------------------------------------------------
// Static reference content (verified against NIST / NSA sources, Dec 2026)
// ---------------------------------------------------------------------------

const NIST_URL =
  "https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards";

const STANDARDS = [
  { fips: "FIPS 203", name: "ML-KEM", job: "Key establishment", basedOn: "CRYSTALS-Kyber", status: "Final · Aug 13, 2024", note: "ML-KEM-768 is the default; ML-KEM-1024 for CNSA 2.0." },
  { fips: "FIPS 204", name: "ML-DSA", job: "Digital signatures", basedOn: "CRYSTALS-Dilithium", status: "Final · Aug 13, 2024", note: "ML-DSA-44 / 65 / 87; the primary signature replacement." },
  { fips: "FIPS 205", name: "SLH-DSA", job: "Digital signatures (backup)", basedOn: "SPHINCS+", status: "Final · Aug 13, 2024", note: "Hash-based only — the fallback if lattice signatures weaken." },
  { fips: "FIPS 206", name: "FN-DSA", job: "Compact signatures", basedOn: "FALCON", status: "In development", note: "Small signatures for constrained uses; not yet final." },
  { fips: "—", name: "HQC", job: "Key establishment (backup)", basedOn: "Code-based", status: "Selected · Mar 11, 2025", note: "Diversity backup for ML-KEM; standard still in drafting." },
];

const CNSA_TIMELINE = [
  { system: "Software & firmware signing", prefer: "2025", exclusive: "2030" },
  { system: "Traditional networking equipment (VPNs, routers)", prefer: "2026", exclusive: "2030" },
  { system: "Web browsers, servers & cloud services", prefer: "2025", exclusive: "2033" },
  { system: "Operating systems", prefer: "2027", exclusive: "2033" },
  { system: "Niche equipment (constrained devices, large PKI)", prefer: "2030", exclusive: "2033" },
  { system: "Custom applications & legacy equipment", prefer: "—", exclusive: "Update or replace by 2033" },
];

const KEY_DATES = [
  { date: "Jan 1, 2027", what: "CNSA 2.0 required in all new National Security System acquisitions (CNSSP 15)." },
  { date: "Dec 31, 2030", what: "NSS equipment that can't support CNSA 2.0 is phased out; high-value federal systems must use PQC key establishment." },
  { date: "Dec 31, 2031", what: "CNSA 2.0 mandated for use across NSS; high-value federal systems must use PQC signatures." },
  { date: "After 2030", what: "NIST IR 8547 deprecates quantum-vulnerable key establishment and signature algorithms." },
  { date: "By 2035", what: "NSM-10 goal: the full NSS transition to quantum-resistant crypto complete." },
];

const OUTLOOK = [
  { year: "2026", title: "Discover & pilot — you are here", detail: "Inventory the estate, pilot hybrid ML-KEM on one service.", state: "current" as const },
  { year: "2027", title: "CNSA 2.0 in all new NSS acquisitions", detail: "CNSSP 15 takes effect Jan 1, 2027; operating systems begin preferring PQC.", state: "future" as const },
  { year: "2030", title: "Signing & networking go exclusive", detail: "Software/firmware signing and networking equipment must use CNSA 2.0; unsupported NSS kit is phased out Dec 31.", state: "future" as const },
  { year: "2031", title: "CNSA 2.0 mandated across NSS", detail: "Quantum-resistant algorithms required for use; PQC signatures required on high-value federal systems.", state: "future" as const },
  { year: "2033", title: "Web, cloud & OS exclusive", detail: "Browsers, servers, cloud and operating systems complete the move; legacy kit updated or replaced.", state: "future" as const },
  { year: "2035", title: "Target state achieved", detail: "NSM-10 goal: the full NSS transition to quantum-resistant crypto complete.", state: "target" as const },
];

const ALG_RISK = [
  { alg: "RSA", attack: "Shor", verdict: "Broken", detail: "Factoring falls in polynomial time." },
  { alg: "DH · ECDH", attack: "Shor", verdict: "Broken", detail: "Discrete logarithms fall the same way." },
  { alg: "DSA · ECDSA · EdDSA", attack: "Shor", verdict: "Broken", detail: "All discrete-log signatures." },
  { alg: "AES-128", attack: "Grover", verdict: "Weakened", detail: "Effective strength halves to ~64 bits." },
  { alg: "AES-256", attack: "Grover", verdict: "Holds", detail: "~128-bit quantum security; the CNSA 2.0 choice." },
  { alg: "SHA-256", attack: "Grover", verdict: "Reduced margin", detail: "Prefer SHA-384/512 for long-lived signatures." },
  { alg: "SHA-384 · SHA-512", attack: "Grover", verdict: "Holds", detail: "CNSA 2.0 hash choices." },
  { alg: "SHA-1 · 3DES", attack: "Classical", verdict: "Already broken", detail: "Retire now, quantum aside." },
];

const PHASES: { title: string; short: string; range: string; blurb: string; items: { key: string; label: string; meta: string }[] }[] = [
  {
    title: "Phase 1 — Discover", short: "Discover", range: "Start here",
    blurb: "You can't migrate what you haven't found. Build the inventory below.",
    items: [
      { key: "p1-inventory", label: "Inventory every cryptographic use: TLS, VPNs, SSH, certificates, code signing, databases, backups", meta: "Inventory · the table above" },
      { key: "p1-vendors", label: "Ask key vendors for their PQC roadmap and FIPS 203 / 204 / 205 support dates", meta: "Vendors · roadmap dates" },
      { key: "p1-data-life", label: "Flag data that must stay confidential 10+ years — that's harvest-now, decrypt-later exposure", meta: "Risk · data lifetime" },
      { key: "p1-cbom", label: "Keep a CBOM-style record (algorithm, key size, owner) for each critical system", meta: "Compliance · CBOM export" },
    ],
  },
  {
    title: "Phase 2 — Assess & prioritize", short: "Assess & Prioritize", range: "After inventory",
    blurb: "Rank by how long the data must stay secret, not by what's easiest to change.",
    items: [
      { key: "p2-rank", label: "Rank assets by sensitivity × data lifetime × quantum vulnerability", meta: "Risk · scoring model" },
      { key: "p2-mosca", label: "Apply Mosca's inequality: if data shelf-life + migration time exceeds the time to a cryptographically relevant quantum computer, the risk is already live", meta: "Risk · Mosca calculator" },
      { key: "p2-owners", label: "Assign an owner and a target date to every critical and high-risk asset", meta: "Governance · owners" },
      { key: "p2-policy", label: "Adopt a crypto-agility rule: no new hard-coded algorithms; new purchases must support PQC", meta: "Policy · crypto-agility" },
    ],
  },
  {
    title: "Phase 3 — Pilot", short: "Pilot", range: "Low-stakes first",
    blurb: "Prove the new algorithms on low-stakes systems before they matter.",
    items: [
      { key: "p3-hybrid-tls", label: "Pilot hybrid key exchange (X25519 + ML-KEM-768) on one internal TLS service", meta: "Engineering · hybrid TLS" },
      { key: "p3-signing", label: "Pilot ML-DSA or LMS / XMSS signing on a non-production code or firmware signing path", meta: "Engineering · signing" },
      { key: "p3-perf", label: "Measure PQC key, ciphertext, and signature sizes against protocol and device limits", meta: "Engineering · performance" },
    ],
  },
  {
    title: "Phase 4 — Migrate in waves", short: "Migrate in Waves", range: "CNSA order",
    blurb: "Follow the CNSA 2.0 order: signing and networking first, everything else by 2033.",
    items: [
      { key: "p4-signing", label: "Move software & firmware signing to CNSA 2.0 algorithms (exclusive by 2030)", meta: "Migration · signing" },
      { key: "p4-network", label: "Migrate VPN and networking-equipment key exchange to ML-KEM (exclusive by 2030)", meta: "Migration · networking" },
      { key: "p4-web-os", label: "Migrate web servers, cloud services, and operating systems (exclusive by 2033)", meta: "Migration · web & OS" },
      { key: "p4-pki", label: "Re-issue PKI certificates on PQC or hybrid chains", meta: "Migration · PKI" },
    ],
  },
  {
    title: "Phase 5 — Decommission & sustain", short: "Sustain", range: "Through 2035",
    blurb: "Close the old doors and keep the inventory alive.",
    items: [
      { key: "p5-fallback", label: "Disable classical-only fallbacks once peers support PQC", meta: "Sustain · fallbacks off" },
      { key: "p5-watch", label: "Track NIST IR 8547: quantum-vulnerable algorithms are deprecated after 2030", meta: "Sustain · standards watch" },
      { key: "p5-review", label: "Re-run the full inventory annually and after any major system change", meta: "Sustain · annual review" },
    ],
  },
];

type LabAlgo = {
  name: string;
  sub: string;
  cat: "Cryptography" | "Search" | "Randomness" | "Optimization";
  visual: "circuit" | "wave" | "qkd" | "dice" | "mesh" | "contour";
  stats: [string, string, string];
  tag: string;
  tagClass: string;
  does: string;
  effect: string;
  tryIt: string;
  snippet?: string;
  caveat?: string;
};

const LAB: LabAlgo[] = [
  {
    name: "Shor's Factoring",
    sub: "Integer factorization · Modular exponentiation",
    cat: "Cryptography", visual: "circuit",
    stats: ["5 qubits", "Depth 42", "Est. fidelity 0.97"],
    tag: "Breaks",
    tagClass: "bg-red-500/15 text-red-300 border-red-400/40",
    does: "Factors large integers and solves discrete logarithms in polynomial time, using period-finding and the quantum Fourier transform — the two hard problems public-key cryptography stands on.",
    effect: "Breaks RSA, DH, ECDH, DSA, ECDSA and EdDSA outright. This is the threat the entire migration plan defends against, and the yardstick for threat modelling: ask of every asset, “what happens when this falls?”",
    tryIt: "Run the qiskit-algorithms Shor demo on AerSimulator factoring 15 or 21. Breaking a real RSA-2048 key would take millions of physical qubits — the simulator run teaches the circuit structure, not an actual break.",
    snippet: `# Qiskit sketch — simulator only
from qiskit_aer.primitives import Sampler
from qiskit_algorithms import Shor

result = Shor(sampler=Sampler()).factor(15)
print(result.factors)  # [[3, 5]]`,
  },
  {
    name: "Grover Search",
    sub: "Amplitude amplification · Unstructured search",
    cat: "Search", visual: "wave",
    stats: ["4 qubits", "Oracle calls 3", "Success p 0.96"],
    tag: "Weakens",
    tagClass: "bg-amber-500/15 text-amber-300 border-amber-400/40",
    does: "Searches an unstructured space of N possibilities in roughly √N steps — a quadratic speedup over brute force, and the best generic quantum attack on symmetric crypto.",
    effect: "Halves effective symmetric strength: AES-128 drops to ~64-bit quantum security, and offline password-hash guessing gets the same quadratic boost. AES-256 and SHA-384/512 keep comfortable margins — which is why they're the CNSA 2.0 choices.",
    tryIt: "Build a small oracle marking one 3–4 bit string, run Grover against AerSimulator, and watch the marked state's probability amplify over a few iterations.",
    snippet: `# Qiskit sketch — simulator only
from qiskit import QuantumCircuit
from qiskit_algorithms import Grover, AmplificationProblem

oracle = QuantumCircuit(3)
oracle.cz(0, 2)
oracle.cz(1, 2)  # phase-marks the target state
problem = AmplificationProblem(oracle, is_good_state=["111"])
result = Grover().amplify(problem)`,
  },
  {
    name: "QKD — Entanglement (BB84)",
    sub: "Quantum key distribution · BB84 / E91",
    cat: "Cryptography", visual: "qkd",
    stats: ["2 qubits", "Key rate 12 kb/s", "QBER 0.8%"],
    tag: "Protects",
    tagClass: "bg-yellow-500/15 text-yellow-200 border-yellow-400/40",
    does: "Bennett & Brassard's 1984 protocol: key bits are encoded in photon states across two bases. Any eavesdropper's measurement disturbs the states, so interception shows up as a measurable error rate instead of staying silent.",
    effect: "Protects key exchange with eavesdropping detection grounded in physics rather than computational hardness — a fundamentally different guarantee from ML-KEM.",
    tryIt: "Simulate the protocol logic in Qiskit on AerSimulator: Alice sends random bits in random bases, Bob measures in random bases, they sift to matching bases and compare a sample to estimate the error rate. Add an intercept-resend Eve and watch the error rate jump toward ~25%.",
    caveat: "Real BB84 needs a quantum channel plus an authenticated classical channel, works point-to-point, and doesn't replace TLS or PKI. What runs in a simulator is the protocol logic, not photons.",
  },
  {
    name: "Quantum Randomness",
    sub: "QRNG · Entropy sampling & validation",
    cat: "Randomness", visual: "dice",
    stats: ["Entanglement source", "Bias < 0.001", "Throughput 2.4 Gb/s"],
    tag: "Protects",
    tagClass: "bg-yellow-500/15 text-yellow-200 border-yellow-400/40",
    does: "Puts qubits into equal superposition with Hadamard gates and measures them. Each outcome is a random bit born from quantum measurement itself, not from an algorithm stretching a seed.",
    effect: "Protects the foundation everything else sits on — key generation, nonces, salts. Predictable randomness has broken real-world systems more than once, classically, with no quantum computer involved.",
    tryIt: "One qubit, one Hadamard, one measurement = one random bit. Scale to 16 qubits and each AerSimulator shot returns a random 16-bit string; histogram the shots to see the uniform distribution.",
    caveat: "A simulator's randomness is classical pseudo-random underneath — Aer demonstrates the circuit, it does not produce true entropy. Real QRNG needs quantum hardware or a dedicated QRNG device.",
  },
  {
    name: "QAOA Optimization",
    sub: "Combinatorial optimization · Max-Cut problem",
    cat: "Optimization", visual: "mesh",
    stats: ["6 qubits", "p = 3 layers", "Approx. ratio 0.89"],
    tag: "Explores",
    tagClass: "bg-zinc-400/10 text-zinc-200 border-zinc-300/30",
    does: "The Quantum Approximate Optimization Algorithm: a variational method for combinatorial optimization that alternates cost and mixer operators while a classical optimizer tunes the angles.",
    effect: "Neither breaks nor protects anything today. Its security relevance is research-stage optimization: network segmentation and partitioning (Max-Cut), attack-graph path problems, and sensor or control placement.",
    tryIt: "Run QAOA on a 4–6 node Max-Cut graph with AerSimulator and compare against brute force. The transferable skill is the workflow: problem → cost Hamiltonian → classical optimization loop.",
  },
  {
    name: "VQE — Energy Landscape",
    sub: "Variational eigensolver · Ground state search",
    cat: "Optimization", visual: "contour",
    stats: ["4 qubits", "Iterations 120", "ΔE 1.2e−4"],
    tag: "Explores",
    tagClass: "bg-zinc-400/10 text-zinc-200 border-zinc-300/30",
    does: "The Variational Quantum Eigensolver estimates a Hamiltonian's ground-state energy with a parameterized circuit plus a classical optimizer — the template hybrid algorithm of the NISQ era.",
    effect: "Built for chemistry and materials, not security. Its value here is indirect: the variational pattern it teaches is the same one QAOA uses, and its noise behaviour is the honest baseline for what today's hardware can and can't do.",
    tryIt: "Run the canonical H₂ molecule demo on AerSimulator with a small ansatz — worth doing once to learn the loop every variational algorithm shares.",
  },
];

const EXPECTED_FEATURES = [
  { title: "CBOM export", status: "Live", desc: "Export the inventory as CSV, JSON, or a CycloneDX-style CBOM — the format scanners and auditors expect." },
  { title: "Search & filter", status: "Live", desc: "Filter by risk, status, or data type (sample vs. your own), plus free-text search. Essential once an inventory passes a few dozen rows." },
  { title: "Risk analytics", status: "Live", desc: "Risk distribution and status charts so a CISO can see exposure in one glance, not a spreadsheet." },
  { title: "Mosca calculator", status: "Live", desc: "Interactive Mosca's inequality: shelf-life (X) + migration time (Y) > time to CRQC (Z) means act now." },
  { title: "Sample data", status: "Live", desc: "One-click fictional sample inventory for exploring the tool, screenshots, and training — names carry a Sample tag, one-click clear." },
  { title: "TLS / SSH scanner import", status: "Roadmap — expected next", desc: "Paste or import scan output (testssl.sh, ssh-audit, nmap) and auto-create inventory rows. Not yet wired — listed honestly as roadmap." },
  { title: "Vendor PQC readiness tracker", status: "Roadmap — expected next", desc: "Track each vendor's FIPS 203/204/205 support date alongside the assets that depend on them." },
  { title: "Crypto-agility policy checks", status: "Roadmap — expected next", desc: "Flag hard-coded algorithms in new purchases and CI: no new classical-only crypto after a policy date." },
];

// ---------------------------------------------------------------------------

const ALGORITHMS = [
  "RSA", "DH", "ECDH", "DSA", "ECDSA", "EdDSA",
  "AES-128", "AES-192", "AES-256", "3DES",
  "SHA-1", "SHA-256", "SHA-384", "SHA-512",
  "ML-KEM", "ML-DSA", "SLH-DSA", "FN-DSA", "LMS", "XMSS",
  "Hybrid classical + PQC", "Other / unknown",
] as const;

const RISK_STYLE: Record<Asset["risk"], string> = {
  critical: "bg-red-500/15 text-red-300 border-red-400/40",
  high: "bg-amber-500/15 text-amber-300 border-amber-400/40",
  moderate: "bg-yellow-600/10 text-yellow-200/90 border-yellow-500/30",
  low: "bg-emerald-500/10 text-emerald-200/90 border-emerald-400/30",
  unknown: "bg-zinc-500/15 text-zinc-300 border-zinc-400/40",
};

const RISK_BAR: Record<Asset["risk"], string> = {
  critical: "#dc2626",
  high: "#d9a92c",
  moderate: "#b98a1d",
  low: "#7d9b76",
  unknown: "#5b5850",
};

const RISK_COLORS: Record<string, string> = { critical: "#dc2626", high: "#d9a92c", moderate: "#b98a1d", low: "#7d9b76", unknown: "#5b5850" };

const LAB_ICONS: Record<string, typeof Atom> = {
  "Shor's Factoring": Atom,
  "Grover Search": Radar,
  "QKD — Entanglement (BB84)": Waves,
  "Quantum Randomness": Sparkles,
  "QAOA Optimization": RefreshCw,
  "VQE — Energy Landscape": KeyRound,
};

const STATUS_LABEL: Record<string, string> = {
  not_started: "Not started",
  assessing: "Assessing",
  planned: "Planned",
  in_progress: "In Progress",
  migrated: "Migrated",
};

const STATUS_DOT: Record<string, string> = {
  not_started: "#f0663a",
  assessing: "#d9a92c",
  planned: "#a3a099",
  in_progress: "#d9a92c",
  migrated: "#7d9b76",
};

const PURPOSE_LABEL: Record<string, string> = {
  key_exchange: "Key exchange",
  signature: "Signature",
  symmetric_encryption: "Symmetric encryption",
  hashing: "Hashing",
  other: "Crypto asset",
};

const NAV_ITEMS: { id: string; label: string; icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "inventory", label: "Asset Inventory", icon: Database },
  { id: "inventory", label: "Cryptographic Assets", icon: KeyRound },
  { id: "risk", label: "Risk Assessment", icon: ShieldAlert },
  { id: "roadmap", label: "Migration Roadmap", icon: MapIcon },
  { id: "algorithms", label: "Algorithms", icon: Atom },
  { id: "compliance", label: "Compliance", icon: FileText },
  { id: "reports", label: "Reports", icon: BarChart3 },
];

const inputCls =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "block text-xs font-medium text-[var(--dim)] mb-1";
const panelCls = "rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]";

type FormState = {
  name: string;
  system: string;
  algorithm: string;
  keySize: string;
  purpose: string;
  sensitivity: string;
  retentionYears: string;
  owner: string;
  targetAlgorithm: string;
  notes: string;
};

// Where most estates keep the cryptography a quantum computer breaks first.
// Tapping one fills the add-asset form; nothing is saved until "Add asset".
const QUICK_START: { label: string; hint: string; icon: typeof Globe; fill: Pick<FormState, "name" | "system" | "algorithm" | "keySize" | "purpose"> }[] = [
  { label: "Public TLS", hint: "ECDH · X25519", icon: Globe, fill: { name: "Public website TLS", system: "Web / CDN", algorithm: "ECDH", keySize: "X25519 / P-256", purpose: "key_exchange" } },
  { label: "VPN gateway", hint: "RSA-2048", icon: Network, fill: { name: "VPN gateway", system: "Edge firewall", algorithm: "RSA", keySize: "2048-bit", purpose: "key_exchange" } },
  { label: "SSH access", hint: "RSA · Ed25519", icon: SquareTerminal, fill: { name: "SSH access", system: "Bastion / servers", algorithm: "RSA", keySize: "2048-bit", purpose: "key_exchange" } },
  { label: "Code signing", hint: "ECDSA P-256", icon: FileSignature, fill: { name: "Code signing key", system: "CI signing server / HSM", algorithm: "ECDSA", keySize: "P-256", purpose: "signature" } },
  { label: "Root CA", hint: "RSA-4096", icon: BadgeCheck, fill: { name: "Internal root CA", system: "Offline root CA", algorithm: "RSA", keySize: "4096-bit", purpose: "signature" } },
  { label: "Backups", hint: "AES-128 / 256", icon: DatabaseBackup, fill: { name: "Backup encryption", system: "Backup storage", algorithm: "AES-256", keySize: "256-bit", purpose: "symmetric_encryption" } },
];

const EMPTY_FORM: FormState = {
  name: "",
  system: "",
  algorithm: "RSA",
  keySize: "",
  purpose: "key_exchange",
  sensitivity: "internal",
  retentionYears: "",
  owner: "",
  targetAlgorithm: "",
  notes: "",
};

function spark(base: number, seed: number) {
  return Array.from({ length: 14 }, (_, i) => ({ i, v: Math.max(2, base + Math.round(Math.sin((i + seed) * 0.9) * base * 0.35) + i * (base / 16)) }));
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function App() {
  const [loaded, setLoaded] = useState<State | null>(null);
  const state = { data: loaded ?? undefined, isPending: loaded === null, error: null as Error | null };
  const invalidate = () => setLoaded(store.getState());
  useEffect(() => {
    setLoaded(store.getState());
  }, []);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState<string>("all");
  const [algFilter, setAlgFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [demoFilter, setDemoFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [moscaX, setMoscaX] = useState(15);
  const [moscaY, setMoscaY] = useState(5);
  const [moscaZ, setMoscaZ] = useState(12);
  const [activeNav, setActiveNav] = useState("overview");
  const [labSearch, setLabSearch] = useState("");
  const [labCat, setLabCat] = useState<string>("All");
  const [labView, setLabView] = useState<"grid" | "list">("grid");
  const [openLab, setOpenLab] = useState<string | null>(null);
  const [checkFilter, setCheckFilter] = useState<"all" | "done" | "remaining">("all");
  const [checkPhase, setCheckPhase] = useState<number>(-1);

  const [saving, setSaving] = useState(false);
  const save = {
    isPending: saving,
    mutate() {
      const payload = {
        name: form.name.trim(),
        system: form.system.trim(),
        algorithm: form.algorithm as (typeof ALGORITHMS)[number],
        keySize: form.keySize.trim() || null,
        purpose: form.purpose as "key_exchange" | "signature" | "symmetric_encryption" | "hashing" | "other",
        sensitivity: form.sensitivity as "public" | "internal" | "confidential" | "secret",
        retentionYears: form.retentionYears.trim() === "" ? null : Number(form.retentionYears),
        owner: form.owner.trim() || null,
        targetAlgorithm: form.targetAlgorithm.trim() || null,
        notes: form.notes.trim() || null,
      };
      setSaving(true);
      try {
        if (editingId != null) store.updateAsset(editingId, payload);
        else store.addAsset(payload);
        setForm(EMPTY_FORM);
        setEditingId(null);
        setFormError("");
      } catch (error) {
        setFormError(error instanceof Error ? error.message : "Couldn't save that asset.");
      } finally {
        setSaving(false);
        invalidate();
      }
    },
  };

  const setStatus = {
    mutate(args: { id: number; status: string }) {
      try {
        store.updateAsset(args.id, { status: args.status as Status });
      } catch {
        // Status comes from the fixed dropdown; a failure leaves state as-is.
      }
      invalidate();
    },
  };

  const remove = {
    mutate(id: number) {
      store.deleteAsset(id);
      setConfirmDeleteId(null);
      invalidate();
    },
  };

  const toggle = {
    mutate(args: { itemKey: string; done: boolean }) {
      store.setChecklistItem(args.itemKey, args.done);
      invalidate();
    },
  };

  const [loadingDemo, setLoadingDemo] = useState(false);
  const loadDemo = {
    isPending: loadingDemo,
    mutate() {
      setLoadingDemo(true);
      try {
        store.loadDemoData();
      } finally {
        setLoadingDemo(false);
        invalidate();
      }
    },
  };
  const clearDemo = {
    mutate() {
      store.clearDemoData();
      invalidate();
    },
  };

  function download(filename: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function exportCSV(list: Asset[]) {
    const esc = (v: unknown) => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replaceAll('"', '""')}"`; };
    const rows = [["name","system","algorithm","keySize","purpose","sensitivity","retentionYears","owner","status","risk","target","isDemo"].join(","),
      ...list.map(a => [a.name,a.system,a.algorithm,a.keySize ?? "",a.purpose,a.sensitivity,a.retentionYears ?? "",a.owner ?? "",a.status,a.risk,a.targetAlgorithm ?? a.recommendation,a.isDemo].map(esc).join(","))].join("\n");
    download("quantum-crypto-inventory.csv", rows, "text/csv");
  }
  function exportCBOM(list: Asset[]) {
    const cbom = { bomFormat: "CycloneDX", specVersion: "1.6", version: 1, metadata: { timestamp: new Date().toISOString(), component: { type: "application", name: "Quantum Cyber Security — CBOM" } },
      components: list.map(a => ({ type: "cryptographic-asset", name: a.name, cryptoProperties: { assetType: "algorithm", algorithmProperties: { primitive: a.algorithm, parameterSetIdentifier: a.keySize ?? undefined }, relatedCryptoMaterialProperties: { type: a.purpose } }, properties: [{ name: "quantum-risk", value: a.risk }, { name: "migration-status", value: a.status }, { name: "is-demo", value: String(a.isDemo) }] })) };
    download("cbom.json", JSON.stringify(cbom, null, 2), "application/json");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setFormError("Give the asset a name first — what system or service uses this cryptography?");
      return;
    }
    save.mutate();
  }

  function startEdit(asset: Asset) {
    setEditingId(asset.id);
    setFormError("");
    setExpandedId(asset.id);
    setForm({
      name: asset.name,
      system: asset.system,
      algorithm: asset.algorithm,
      keySize: asset.keySize ?? "",
      purpose: asset.purpose,
      sensitivity: asset.sensitivity,
      retentionYears: asset.retentionYears != null ? String(asset.retentionYears) : "",
      owner: asset.owner ?? "",
      targetAlgorithm: asset.targetAlgorithm ?? "",
      notes: asset.notes ?? "",
    });
    scrollToId("asset-form");
  }

  const data = state.data;
  const assets = data?.assets ?? [];
  const doneSet = new Set((data?.checklist ?? []).filter((c) => c.done).map((c) => c.itemKey));
  const totalSteps = PHASES.reduce((n, p) => n + p.items.length, 0);
  const exposed = assets.filter((a) => a.status !== "migrated" && (a.risk === "critical" || a.risk === "high"));
  const critical = assets.filter((a) => a.status !== "migrated" && a.risk === "critical");
  const migrated = assets.filter((a) => a.status === "migrated");
  const inProgress = assets.filter((a) => a.status === "in_progress" || a.status === "assessing" || a.status === "planned");
  const migratedOrProgress = migrated.length + inProgress.length;
  const roadmapPct = totalSteps ? Math.round((doneSet.size / totalSteps) * 100) : 0;
  const demoCount = assets.filter(a => a.isDemo).length;
  const algOptions = useMemo(() => [...new Set(assets.map(a => a.algorithm))].sort(), [assets]);
  const filtered = useMemo(() => assets.filter(a => {
    if (riskFilter !== "all" && a.risk !== riskFilter) return false;
    if (algFilter !== "all" && a.algorithm !== algFilter) return false;
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    if (demoFilter === "demo" && !a.isDemo) return false;
    if (demoFilter === "real" && a.isDemo) return false;
    if (search.trim()) { const q = search.toLowerCase(); if (!`${a.name} ${a.system} ${a.algorithm} ${a.owner ?? ""}`.toLowerCase().includes(q)) return false; }
    return true;
  }), [assets, riskFilter, algFilter, statusFilter, demoFilter, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const riskChart = ["critical","high","moderate","low","unknown"].map(r => ({ name: r, value: assets.filter(a => a.risk === r).length })).filter(d => d.value > 0);
  const statusChart = Object.keys(STATUS_LABEL).map(s => ({ name: STATUS_LABEL[s] ?? s, value: assets.filter(a => a.status === s).length })).filter(d => d.value > 0);
  const moscaRisk = moscaX + moscaY > moscaZ;
  const phasesComplete = PHASES.filter(p => p.items.every(it => doneSet.has(it.key))).length;
  const currentPhaseIdx = PHASES.findIndex(p => !p.items.every(it => doneSet.has(it.key)));
  const shownPhaseIdx = checkPhase >= 0 ? checkPhase : (currentPhaseIdx >= 0 ? currentPhaseIdx : 0);
  const shownPhase = PHASES[shownPhaseIdx] ?? PHASES[0]!;
  const shownDone = shownPhase.items.filter(it => doneSet.has(it.key)).length;
  const shownItems = shownPhase.items.filter(it => checkFilter === "all" ? true : checkFilter === "done" ? doneSet.has(it.key) : !doneSet.has(it.key));
  const labFiltered = LAB.filter(a => (labCat === "All" || a.cat === labCat) && (!labSearch.trim() || `${a.name} ${a.sub}`.toLowerCase().includes(labSearch.toLowerCase())));
  const nextSteps = exposed.slice(0, 3);
  const crossing = (() => {
    const safe = assets.filter(a => a.status === "migrated" || a.risk === "low").length;
    const moving = assets.filter(a => a.status === "in_progress" && a.risk !== "low").length;
    return { safe, moving, todo: assets.length - safe - moving };
  })();
  const riskCounts = (["critical", "high", "moderate", "low", "unknown"] as const).map(r => ({ risk: r, count: assets.filter(a => a.risk === r).length }));
  const statusCounts = Object.keys(STATUS_LABEL).map(s => ({ status: s, label: STATUS_LABEL[s] ?? s, count: assets.filter(a => a.status === s).length }));
  const hndlAssets = assets.filter(a => a.status !== "migrated" && a.retentionYears != null && a.retentionYears >= 10 && (a.risk === "critical" || a.risk === "high"));
  const reportDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  function buildReport(): string {
    const lines: string[] = [];
    lines.push("# Post-Quantum Cryptography Migration Report");
    lines.push("");
    lines.push(`Generated ${reportDate} · ${assets.length} assets inventoried${demoCount ? ` (includes ${demoCount} sample assets — fictional)` : ""} · Roadmap ${roadmapPct}% complete`);
    lines.push("");
    lines.push("## Executive risk summary");
    lines.push("");
    lines.push(`- Quantum-exposed assets (critical or high risk, not yet migrated): **${exposed.length}**`);
    lines.push(`- Critical risk: **${critical.length}** · Migrated: **${migrated.length}** · In progress / assessing / planned: **${inProgress.length}**`);
    lines.push("");
    lines.push("| Quantum risk | Assets |");
    lines.push("| --- | ---: |");
    for (const r of riskCounts) lines.push(`| ${r.risk.charAt(0).toUpperCase()}${r.risk.slice(1)} | ${r.count} |`);
    lines.push("");
    lines.push("| Migration status | Assets |");
    lines.push("| --- | ---: |");
    for (const s of statusCounts) lines.push(`| ${s.label} | ${s.count} |`);
    lines.push("");
    lines.push("## Harvest-now, decrypt-later exposure");
    lines.push("");
    lines.push("Assets on quantum-vulnerable algorithms whose data must stay secret for 10+ years — an adversary can record this traffic or data today and decrypt it once a cryptographically relevant quantum computer exists.");
    lines.push("");
    if (hndlAssets.length === 0) {
      lines.push("None identified in the current inventory.");
    } else {
      lines.push("| Asset | Algorithm | Secret for | Sensitivity | Owner | Migration target |");
      lines.push("| --- | --- | ---: | --- | --- | --- |");
      for (const a of hndlAssets) lines.push(`| ${a.name} | ${a.algorithm}${a.keySize ? ` ${a.keySize}` : ""} | ${a.retentionYears} yrs | ${a.sensitivity} | ${a.owner ?? "Unassigned"} | ${a.targetAlgorithm ?? a.recommendation} |`);
    }
    lines.push("");
    lines.push("## Asset detail");
    lines.push("");
    if (assets.length === 0) {
      lines.push("No assets in the inventory yet.");
    } else {
      lines.push("| Asset | System | Algorithm | Risk | Status | Target |");
      lines.push("| --- | --- | --- | --- | --- | --- |");
      for (const a of assets) lines.push(`| ${a.name}${a.isDemo ? " (sample)" : ""} | ${a.system || "—"} | ${a.algorithm}${a.keySize ? ` ${a.keySize}` : ""} | ${a.risk} | ${STATUS_LABEL[a.status] ?? a.status} | ${a.targetAlgorithm ?? a.recommendation} |`);
    }
    lines.push("");
    lines.push("## Migration progress");
    lines.push("");
    lines.push(`Overall roadmap: **${roadmapPct}%** — ${doneSet.size} of ${totalSteps} checklist steps complete, ${phasesComplete} of ${PHASES.length} phases fully done.`);
    lines.push("");
    for (const phase of PHASES) {
      const done = phase.items.filter(it => doneSet.has(it.key)).length;
      lines.push(`### ${phase.title} — ${done}/${phase.items.length} steps`);
      lines.push("");
      for (const item of phase.items) lines.push(`- [${doneSet.has(item.key) ? "x" : " "}] ${item.label}`);
      lines.push("");
    }
    lines.push("## Method");
    lines.push("");
    lines.push("Risk is computed per asset from its algorithm, data sensitivity, and required secrecy lifetime: Shor's algorithm breaks RSA, DH, ECDH, DSA, ECDSA and EdDSA; Grover's algorithm halves symmetric strength (AES-128 → ~64-bit). Migration targets follow FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA) and the NSA CNSA 2.0 suite.");
    lines.push("");
    return lines.join("\n");
  }

  function navTo(id: string) {
    setActiveNav(id);
    scrollToId(id);
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] font-[family-name:var(--font-sans)] text-[var(--text)]">
      <div className="lg:flex">
        {/* ── Sidebar (desktop) ─────────────────────────────── */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-[var(--border)] bg-[#0a0a0b] px-3 py-5 lg:flex" aria-label="Primary">
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/10 text-[var(--accent)]"><Shield className="h-5 w-5" /></span>
            <span className="leading-tight">
              <span className="block text-[15px] font-bold">Quantum</span>
              <span className="block text-[13px] font-medium text-[var(--accent)]">Cyber Security</span>
            </span>
          </div>
          <nav className="mt-8 flex-1 space-y-1">
            {NAV_ITEMS.map((item, i) => {
              const Icon = item.icon;
              const active = activeNav === item.id && (i === 0 || NAV_ITEMS.findIndex(n => n.id === item.id) === i);
              return (
                <button key={`${item.label}-${i}`} type="button" onClick={() => navTo(item.id)} aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${active ? "border border-amber-400/30 bg-gradient-to-r from-amber-500/20 to-transparent font-semibold text-[var(--text)]" : "text-[var(--dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"}`}>
                  <Icon className="h-4.5 w-4.5 shrink-0" /> {item.label}
                  {item.label === "Migration Roadmap" && <span className="ml-auto rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] text-[var(--dim)]">5</span>}
                </button>
              );
            })}
          </nav>
          <div className="space-y-1 border-t border-[var(--border)] pt-3">
            <div className={`${panelCls} mb-3 p-3`}>
              <p className="text-[11px] uppercase tracking-wide text-[var(--dim)]">Current plan</p>
              <p className="mt-0.5 text-sm font-semibold">Quantum-Safe Migration</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" style={{ width: `${roadmapPct}%` }} /></div>
              <p className="mt-1.5 text-xs text-[var(--dim)]">{roadmapPct}% complete · {doneSet.size} of {totalSteps} steps</p>
            </div>
            <button type="button" onClick={() => navTo("reports")} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"><Settings className="h-4.5 w-4.5" /> Settings</button>
            <button type="button" onClick={() => navTo("compliance")} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"><LifeBuoy className="h-4.5 w-4.5" /> Help &amp; Support</button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* ── Mobile top bar ─────────────────────────────── */}
          <div className="border-b border-[var(--border)] bg-[#0a0a0b] px-4 pb-3 pt-4 lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/10 text-[var(--accent)]"><Shield className="h-4.5 w-4.5" /></span>
              <span className="text-sm font-bold leading-tight">Quantum <span className="text-[var(--accent)]">Cyber Security</span></span>
              <button type="button" onClick={() => exportCBOM(assets)} disabled={!assets.length} className="ml-auto rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--on-accent)] disabled:opacity-40">Export Plan</button>
            </div>
            <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1" aria-label="Sections">
              {NAV_ITEMS.map((item, i) => (
                <button key={`m-${item.label}-${i}`} type="button" onClick={() => navTo(item.id)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${activeNav === item.id ? "border-amber-400/40 bg-amber-500/15 text-amber-100" : "border-[var(--border)] text-[var(--dim)]"}`}>{item.label}</button>
              ))}
            </nav>
          </div>

          <main className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6">
            {/* ── Header ─────────────────────────────── */}
            <header id="overview" className="scroll-mt-4 pt-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-[var(--dim)]">Security Operations <span className="mx-1">/</span> <span className="text-[var(--text)]">Post-Quantum Readiness</span></p>
                  <h1 className="mt-1.5 text-[26px] font-bold leading-tight sm:text-4xl">Post-Quantum Cryptography <span className="bg-gradient-to-r from-amber-200 via-[var(--accent)] to-amber-600 bg-clip-text text-transparent">Migration</span> Planner</h1>
                  <p className="mt-1.5 max-w-2xl text-sm text-[var(--dim)]">Plan, prioritize and track your transition to quantum-safe cryptography.</p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                    <span className="sr-only">Search assets, algorithms</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dim)]" />
                    <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search assets, algorithms…" className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--accent)]" />
                  </label>
                  <span className="relative hidden text-[var(--dim)] sm:block"><Bell className="h-5 w-5" />{critical.length > 0 && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500" />}</span>
                  <button type="button" onClick={() => exportCBOM(assets)} disabled={!assets.length} className="hidden items-center gap-2 rounded-lg bg-gradient-to-r from-amber-300 to-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40 lg:inline-flex"><Download className="h-4 w-4" /> Export Plan</button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => loadDemo.mutate()} disabled={loadDemo.isPending} className="rounded-lg border border-amber-400/50 px-3.5 py-2 text-sm font-medium text-amber-200 disabled:opacity-50">{loadDemo.isPending ? "Loading samples…" : demoCount ? "Reload sample inventory (10 fictional assets)" : "Load sample inventory"}</button>
                {demoCount > 0 && <button type="button" onClick={() => clearDemo.mutate()} className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-sm text-[var(--dim)]">Clear sample data only</button>}
                <button type="button" onClick={() => exportCSV(assets)} disabled={!assets.length} className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-sm disabled:opacity-40">Export CSV</button>
                <button type="button" onClick={() => scrollToId("asset-form")} className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-sm">+ Add asset</button>
                {demoCount > 0 && <span className="text-xs text-[var(--dim)]">{demoCount} sample assets loaded — fictional, tagged “Sample”, cleared separately from your own.</span>}
              </div>
            </header>

            {/* ── Stat cards ─────────────────────────────── */}
            <section aria-label="Migration readiness" className="mt-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Assets inventoried" value={assets.length.toLocaleString()} sub="Total cryptographic assets discovered" icon={<Database className="h-4.5 w-4.5" />} pill={assets.length ? `${demoCount} sample` : "Start below"} sparkData={spark(Math.max(4, assets.length), 1)} color="#d9a92c" />
                <StatCard label="Quantum-exposed assets" value={exposed.length.toLocaleString()} sub="Using vulnerable algorithms" icon={<Atom className="h-4.5 w-4.5" />} pill={assets.length ? `${Math.round((exposed.length / Math.max(1, assets.length)) * 100)}% of estate` : "—"} sparkData={spark(Math.max(4, exposed.length), 4)} color="#c9a24b" />
                <StatCard label="Critical risk count" value={critical.length.toLocaleString()} sub="Require immediate migration" icon={<ShieldAlert className="h-4.5 w-4.5" />} pill={critical.length ? `▲ ${critical.length} live` : "None"} pillClass={critical.length ? "bg-red-500/15 text-red-300" : undefined} sparkData={spark(Math.max(3, critical.length + 2), 8)} color="#dc2626" dot={critical.length > 0} />
                <div className={`${panelCls} relative overflow-hidden p-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/10 text-[var(--accent)]"><RefreshCw className="h-4.5 w-4.5" /></span><span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--dim)]">Roadmap progress</span></span>
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">{doneSet.size} of {totalSteps} steps</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-4xl font-bold">{roadmapPct}%</p>
                      <p className="mt-0.5 text-xs text-[var(--dim)]">of roadmap steps complete<br />{migratedOrProgress} of {assets.length} assets migrated or in progress</p>
                    </div>
                    <Gauge pct={roadmapPct} />
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-gradient-to-r from-amber-200 via-[var(--accent)] to-amber-600" style={{ width: `${roadmapPct}%` }} /></div>
                  <p className="mt-1.5 flex justify-between text-xs text-[var(--dim)]"><span>{doneSet.size} / {totalSteps} steps</span><span className="text-[var(--accent)]">{roadmapPct >= 50 ? "On track" : "Getting started"}</span></p>
                </div>
              </div>
            </section>

            {/* ── Inventory table ─────────────────────────────── */}
            <section id="inventory" aria-label="Cryptographic asset inventory" className={`${panelCls} mt-5 scroll-mt-4 overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
                <div className="min-w-0">
                  <h2 className="font-semibold">Cryptographic Asset Inventory</h2>
                  <p className="text-xs text-[var(--dim)]">{assets.length} assets · <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 align-middle" /> Risk computed from algorithm, sensitivity &amp; data lifetime{demoCount ? ` · includes ${demoCount} sample` : ""}</p>
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="flt-risk">Filter by risk</label>
                  <select id="flt-risk" className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm" value={riskFilter} onChange={e => { setRiskFilter(e.target.value); setPage(1); }}>
                    <option value="all">All Risks</option><option value="critical">Critical</option><option value="high">High</option><option value="moderate">Moderate</option><option value="low">Low</option><option value="unknown">Unknown</option>
                  </select>
                  <label className="sr-only" htmlFor="flt-alg">Filter by algorithm</label>
                  <select id="flt-alg" className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm" value={algFilter} onChange={e => { setAlgFilter(e.target.value); setPage(1); }}>
                    <option value="all">All Algorithms</option>{algOptions.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                  <label className="sr-only" htmlFor="flt-status">Filter by status</label>
                  <select id="flt-status" className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
                    <option value="all">All Status</option>{Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <label className="sr-only" htmlFor="flt-demo">Filter by data type</label>
                  <select id="flt-demo" className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm" value={demoFilter} onChange={e => { setDemoFilter(e.target.value); setPage(1); }}>
                    <option value="all">All data</option><option value="demo">Sample only</option><option value="real">My data only</option>
                  </select>
                  <button type="button" onClick={() => { setRiskFilter("all"); setAlgFilter("all"); setStatusFilter("all"); setDemoFilter("all"); setSearch(""); setPage(1); }} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-2 text-sm"><SlidersHorizontal className="h-4 w-4" /> Filters</button>
                  <button type="button" onClick={() => exportCSV(filtered)} disabled={!filtered.length} title="Download the rows that match the current filters as CSV" className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-40">Export view</button>
                </div>
              </div>

              {state.isPending && <p className="px-4 py-6 text-sm text-[var(--dim)]">Loading your inventory…</p>}
              {state.error && <p role="alert" className="px-4 py-6 text-sm text-red-300">Couldn't load the inventory. Pull to retry shortly.</p>}
              {data && assets.length === 0 && (
                <div className="px-4 py-8 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">Start with these — tap one to fill the form</p>
                  <ul aria-label="Quick-start assets" className="mx-auto mt-3 grid max-w-2xl grid-cols-2 gap-2 sm:grid-cols-3">
                    {QUICK_START.map(q => {
                      const Icon = q.icon;
                      return (
                        <li key={q.label}>
                          <button type="button" onClick={() => { setEditingId(null); setFormError(""); setForm({ ...EMPTY_FORM, ...q.fill }); const el = document.getElementById("f-name"); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus({ preventScroll: true }); }} className="flex w-full items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[#0a0a0c] px-3 py-2.5 text-left hover:border-amber-400/50">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/10 text-[var(--accent)]"><Icon className="h-4 w-4" strokeWidth={1.6} /></span>
                            <span className="min-w-0"><span className="block truncate text-sm font-medium">{q.label}</span><span className="block truncate font-mono text-[11px] text-[var(--dim)]">{q.hint}</span></span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mx-auto mt-3 max-w-lg text-sm text-[var(--dim)]">No assets yet. Load the sample inventory to see the table working, or add the obvious ones first: main TLS endpoints, VPNs, SSH access, code-signing keys, and anything encrypting data that must stay secret a decade or more.</p>
                </div>
              )}
              {assets.length > 0 && filtered.length === 0 && <p className="px-4 py-6 text-sm text-[var(--dim)]">No assets match those filters. Use Filters to reset, or clear the search.</p>}

              {filtered.length > 0 && (
                <>
                  <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_110px_minmax(0,1.2fr)_110px_28px] gap-3 border-b border-[var(--border)] bg-[var(--surface-2)]/60 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--dim)] lg:grid" aria-hidden="true">
                    <span>Asset</span><span>Algorithm / Protocol</span><span>Location / Owner</span><span>Quantum Risk</span><span>Migration Status</span><span>Target</span><span />
                  </div>
                  <ul>
                    {pageRows.map((asset) => {
                      const open = expandedId === asset.id;
                      return (
                        <li key={asset.id} className="relative border-b border-[var(--border)] last:border-b-0">
                          <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: RISK_BAR[asset.risk] }} aria-hidden="true" />
                          <div className="grid gap-2 px-4 py-3 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_110px_minmax(0,1.2fr)_110px_28px] lg:items-center lg:gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent)]"><KeyRound className="h-4 w-4" /></span>
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-medium">{asset.name} {asset.isDemo && <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200">Sample</span>}</span>
                                <span className="block truncate text-xs text-[var(--dim)]">{PURPOSE_LABEL[asset.purpose] ?? asset.purpose} · ID: CA-{String(asset.id).padStart(4, "0")}</span>
                              </span>
                            </div>
                            <div className="pl-12 text-sm lg:pl-0">
                              <p className="font-[family-name:var(--font-mono)] text-[13px]">{asset.algorithm}{asset.keySize ? ` ${asset.keySize}` : ""}</p>
                              <p className="text-xs text-[var(--dim)]">{asset.targetAlgorithm ? `→ ${asset.targetAlgorithm}` : asset.recommendation.split(";")[0]}</p>
                            </div>
                            <p className="pl-12 text-sm lg:pl-0">{asset.system || "—"}<span className="block text-xs text-[var(--dim)]">{asset.owner ?? "Unassigned"}</span></p>
                            <span className={`ml-12 inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide lg:ml-0 ${RISK_STYLE[asset.risk]}`}><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: RISK_BAR[asset.risk] }} />{asset.status === "migrated" ? "Low" : asset.risk}</span>
                            <div className="pl-12 lg:pl-0">
                              <p className="flex items-center gap-2 text-sm"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: STATUS_DOT[asset.status] }} />{STATUS_LABEL[asset.status] ?? asset.status}</p>
                              {asset.status === "in_progress" && <span className="mt-1.5 block h-1 w-28 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="block h-full w-3/5 rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" /></span>}
                              {asset.status === "assessing" && <span className="mt-1.5 block h-1 w-28 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="block h-full w-2/5 rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" /></span>}
                              {asset.status === "planned" && <span className="mt-1.5 block h-1 w-28 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="block h-full w-1/5 rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" /></span>}
                            </div>
                            <p className={`pl-12 text-sm lg:pl-0 ${asset.status === "migrated" ? "font-medium text-emerald-300/90" : "text-[var(--dim)]"}`}>{asset.status === "migrated" ? "Completed" : asset.retentionYears != null ? `${asset.retentionYears} yr data` : "—"}</p>
                            <button type="button" onClick={() => setExpandedId(open ? null : asset.id)} aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} details for ${asset.name}`} className="hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface-2)] lg:flex">{open ? <ChevronDown className="h-4.5 w-4.5" /> : <ChevronRight className="h-4.5 w-4.5" />}</button>
                          </div>
                          <div className="flex flex-wrap gap-2 px-4 pb-3 pl-[52px] lg:hidden">
                            <button type="button" onClick={() => setExpandedId(open ? null : asset.id)} aria-expanded={open} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs">{open ? "Hide details" : "Details"}</button>
                          </div>
                          {open && (
                            <div className="border-t border-[var(--border)] bg-[var(--surface-2)]/40 px-4 py-3 pl-[52px]">
                              <p className="text-sm text-[var(--dim)]">{asset.riskNote}</p>
                              <p className="mt-1 text-sm"><span className="text-[var(--dim)]">Plan: </span>{asset.targetAlgorithm ?? asset.recommendation}</p>
                              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--dim)]">
                                <span>Sensitivity: {asset.sensitivity}</span>
                                {asset.retentionYears != null && <span>Secret for: {asset.retentionYears} yrs</span>}
                                {asset.owner && <span>Owner: {asset.owner}</span>}
                              </div>
                              {asset.notes && <p className="mt-2 text-sm text-[var(--dim)]">{asset.notes}</p>}
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <label className="sr-only" htmlFor={`status-${asset.id}`}>Migration status for {asset.name}</label>
                                <select id={`status-${asset.id}`} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-sm" value={asset.status} onChange={(e) => setStatus.mutate({ id: asset.id, status: e.target.value })}>
                                  {Object.entries(STATUS_LABEL).map(([value, label]) => (<option key={value} value={value}>{label}</option>))}
                                </select>
                                <button type="button" onClick={() => startEdit(asset)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm">Edit</button>
                                {confirmDeleteId === asset.id ? (
                                  <>
                                    <button type="button" onClick={() => remove.mutate(asset.id)} className="rounded-lg bg-red-500/20 px-3 py-1.5 text-sm font-medium text-red-200">Confirm delete</button>
                                    <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm">Keep</button>
                                  </>
                                ) : (
                                  <button type="button" onClick={() => setConfirmDeleteId(asset.id)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--dim)]">Delete</button>
                                )}
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-[var(--dim)]">
                    <p>Showing {filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} assets</p>
                    <div className="ml-auto flex items-center gap-1.5">
                      <button type="button" aria-label="Previous page" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] disabled:opacity-40"><ChevronRight className="h-4 w-4 rotate-180" /></button>
                      {Array.from({ length: pageCount }, (_, i) => i + 1).slice(0, 5).map(n => (
                        <button key={n} type="button" onClick={() => setPage(n)} aria-current={n === safePage ? "page" : undefined} className={`h-8 w-8 rounded-lg border text-sm ${n === safePage ? "border-amber-400/50 bg-amber-500/20 font-semibold text-amber-100" : "border-[var(--border)]"}`}>{n}</button>
                      ))}
                      {pageCount > 5 && <span className="px-1">… {pageCount}</span>}
                      <button type="button" aria-label="Next page" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                      <label className="ml-2 flex items-center gap-1.5 text-xs">Rows:
                        <select aria-label="Rows per page" className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-sm text-[var(--text)]" value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}>
                          <option value={8}>8</option><option value={16}>16</option><option value={50}>50</option>
                        </select>
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* Add / edit form */}
              <form id="asset-form" onSubmit={onSubmit} className="scroll-mt-4 border-t border-[var(--border)] p-4">
                <h3 className="text-sm font-semibold">{editingId != null ? "Edit asset" : "Add an asset"}</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label htmlFor="f-name" className={labelCls}>Asset name *</label>
                    <input id="f-name" maxLength={200} required className={inputCls} placeholder="e.g. Customer VPN gateway" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="f-system" className={labelCls}>System / location</label>
                    <input id="f-system" maxLength={200} className={inputCls} placeholder="e.g. Edge firewall, prod AWS, code signing server" value={form.system} onChange={(e) => setForm({ ...form, system: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="f-alg" className={labelCls}>Algorithm in use</label>
                    <select id="f-alg" className={inputCls} value={form.algorithm} onChange={(e) => setForm({ ...form, algorithm: e.target.value })}>
                      {ALGORITHMS.map((a) => (<option key={a} value={a}>{a}</option>))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-key" className={labelCls}>Key size / curve</label>
                    <input id="f-key" maxLength={60} className={inputCls} placeholder="e.g. 2048-bit, P-256, X25519" value={form.keySize} onChange={(e) => setForm({ ...form, keySize: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="f-purpose" className={labelCls}>Purpose</label>
                    <select id="f-purpose" className={inputCls} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })}>
                      <option value="key_exchange">Key exchange / encryption</option>
                      <option value="signature">Digital signature</option>
                      <option value="symmetric_encryption">Symmetric encryption</option>
                      <option value="hashing">Hashing</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-sens" className={labelCls}>Data sensitivity</label>
                    <select id="f-sens" className={inputCls} value={form.sensitivity} onChange={(e) => setForm({ ...form, sensitivity: e.target.value })}>
                      <option value="public">Public</option>
                      <option value="internal">Internal</option>
                      <option value="confidential">Confidential</option>
                      <option value="secret">Secret</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-ret" className={labelCls}>Years data must stay secret</label>
                    <input id="f-ret" min={0} max={200} step={1} className={inputCls} type="number" placeholder="e.g. 15" value={form.retentionYears} onChange={(e) => setForm({ ...form, retentionYears: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="f-owner" className={labelCls}>Owner</label>
                    <input id="f-owner" maxLength={120} className={inputCls} placeholder="Person or team" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="f-target" className={labelCls}>Planned target (optional)</label>
                    <input id="f-target" maxLength={120} className={inputCls} placeholder="e.g. ML-KEM-768 hybrid" value={form.targetAlgorithm} onChange={(e) => setForm({ ...form, targetAlgorithm: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label htmlFor="f-notes" className={labelCls}>Notes</label>
                    <input id="f-notes" maxLength={1000} className={inputCls} placeholder="Vendor, constraints, deadlines…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                </div>
                {formError && <p role="alert" className="mt-3 text-sm text-red-300">{formError}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="submit" disabled={save.isPending} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
                    {editingId != null ? "Save changes" : "Add asset"}
                  </button>
                  {editingId != null && (
                    <button type="button" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); setFormError(""); }} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm">
                      Cancel edit
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* ── Bottom row: roadmap mini / risk donut / next steps ── */}
            <section id="risk" aria-label="Roadmap snapshot, risk distribution and next steps" className="mt-5 grid scroll-mt-4 grid-cols-1 gap-3 lg:grid-cols-3">
              <div className={`${panelCls} p-4`}>
                <div className="flex items-baseline justify-between gap-2">
                  <div><h2 className="font-semibold">Migration Roadmap</h2><p className="text-xs text-[var(--dim)]">Phases across the 5-step plan</p></div>
                  <button type="button" onClick={() => navTo("roadmap")} className="shrink-0 text-xs font-medium text-[var(--accent)]">View Timeline →</button>
                </div>
                <div className="relative mt-6">
                  <div className="absolute left-0 right-0 top-4 h-0.5 bg-[var(--surface-2)]" aria-hidden="true" />
                  <div className="absolute left-0 top-4 h-0.5 bg-gradient-to-r from-amber-200 to-[var(--accent)]" style={{ width: `${roadmapPct}%` }} aria-hidden="true" />
                  <ol className="relative grid grid-cols-5 gap-1">
                    {PHASES.map((phase, i) => {
                      const doneCount = phase.items.filter((it) => doneSet.has(it.key)).length;
                      const complete = doneCount === phase.items.length;
                      const active = i === currentPhaseIdx;
                      return (
                        <li key={phase.title} className="flex flex-col items-center text-center">
                          <span className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold ${complete ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]" : active ? "border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)] shadow-[0_0_0_4px_rgba(217,169,44,0.15)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>{complete ? <Check className="h-4 w-4" /> : i + 1}</span>
                          <span className="mt-2 text-[10px] font-semibold leading-tight">{phase.short}</span>
                          <span className={`mt-0.5 text-[10px] ${complete ? "text-emerald-300/90" : active ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>{complete ? "Completed" : active ? "In Progress" : "Planned"}</span>
                          <span className="text-[9px] text-[var(--dim)]">{phase.range}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
                <div className="mt-5 h-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" style={{ width: `${roadmapPct}%` }} /></div>
              </div>

              <div className={`${panelCls} p-4`}>
                <h2 className="font-semibold">Risk Distribution</h2>
                <p className="text-xs text-[var(--dim)]">By quantum exposure level</p>
                {assets.length === 0 ? (
                  <p className="mt-4 text-sm text-[var(--dim)]">No assets yet — load the sample inventory or add your own to see the distribution.</p>
                ) : (
                  <div className="mt-2 flex items-center gap-4">
                    <div className="relative h-32 w-32 shrink-0">
                      <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={riskChart} dataKey="value" nameKey="name" innerRadius={38} outerRadius={58} paddingAngle={2} strokeWidth={0}>{riskChart.map(d => <Cell key={d.name} fill={RISK_COLORS[d.name] ?? "#888"} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-xl font-bold">{exposed.length}</span><span className="text-[10px] text-[var(--dim)]">Exposed</span></div>
                    </div>
                    <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
                      {["critical", "high", "moderate", "low", "unknown"].map(r => {
                        const n = assets.filter(a => a.risk === r).length;
                        return <li key={r} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: RISK_COLORS[r] }} /><span className="capitalize text-[var(--dim)]">{r === "moderate" ? "Moderate" : r}</span><span className="ml-auto font-semibold">{n}</span></li>;
                      })}
                    </ul>
                  </div>
                )}
              </div>

              <div className={`${panelCls} border-amber-400/25 p-4`}>
                <div className="flex items-baseline justify-between gap-2">
                  <div><h2 className="font-semibold">Recommended Next Steps</h2><p className="text-xs text-[var(--dim)]">Prioritized from your live inventory</p></div>
                  <button type="button" onClick={() => navTo("inventory")} className="shrink-0 text-xs font-medium text-[var(--accent)]">View All</button>
                </div>
                {nextSteps.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--dim)]">{assets.length === 0 ? "Add or load assets and the highest-risk migrations will be listed here, in order." : "Nothing critical or high-risk is outstanding. Keep the inventory current and work the roadmap below."}</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {nextSteps.map(a => (
                      <li key={a.id}>
                        <button type="button" onClick={() => { setExpandedId(a.id); navTo("inventory"); }} className="flex w-full items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-2.5 text-left hover:border-amber-400/40">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)]" style={{ color: RISK_BAR[a.risk] }}><ShieldAlert className="h-4 w-4" /></span>
                          <span className="min-w-0"><span className="block truncate text-sm font-medium">Migrate {a.name}</span><span className="block truncate text-xs text-[var(--dim)]">{a.targetAlgorithm ?? a.recommendation}</span></span>
                          <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-[var(--dim)]" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                  <figure className="overflow-hidden rounded-lg border border-[var(--border)]">
                    <QberMini />
                    <figcaption className="bg-[var(--surface-2)]/60 px-2 py-1 text-[10px] text-[var(--dim)]">BB84 — eavesdropping leaves a trace</figcaption>
                  </figure>
                  <figure className="overflow-hidden rounded-lg border border-[var(--border)]">
                    <CrossingMini todo={crossing.todo} moving={crossing.moving} safe={crossing.safe} />
                    <figcaption className="bg-[var(--surface-2)]/60 px-2 py-1 text-[10px] text-[var(--dim)]">{assets.length ? `${crossing.safe} of ${assets.length} quantum-safe` : "The crossing to quantum-safe"}</figcaption>
                  </figure>
                </div>
              </div>
            </section>

            {/* ── Analytics + Mosca ── */}
            {assets.length > 0 && (
              <section aria-label="Status analytics and Mosca calculator" className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className={`${panelCls} p-4`}>
                  <h2 className="font-semibold">Migration status</h2>
                  <p className="text-xs text-[var(--dim)]">Live from your inventory{demoCount ? ` (includes ${demoCount} sample)` : ""}.</p>
                  <div className="mt-3 h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={statusChart}><XAxis dataKey="name" tick={{ fontSize: 10, fill: "#a3a099" }} interval={0} angle={-18} textAnchor="end" height={48} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#a3a099" }} /><Tooltip /><Bar dataKey="value" fill="#d9a92c" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
                </div>
                <div className={`${panelCls} p-4`}>
                  <h2 className="font-semibold">Mosca's inequality calculator</h2>
                  <p className="text-sm text-[var(--dim)]">If <span className="font-mono text-[var(--text)]">X + Y &gt; Z</span> you are already late. X = years data must stay secret, Y = years to migrate, Z = years until a cryptographically relevant quantum computer.</p>
                  <div className="mt-4 space-y-4">
                    {[{ label: "X — Data shelf-life (years)", val: moscaX, set: setMoscaX }, { label: "Y — Migration time (years)", val: moscaY, set: setMoscaY }, { label: "Z — Time to CRQC (years, your estimate)", val: moscaZ, set: setMoscaZ }].map(r => (
                      <div key={r.label}><div className="flex justify-between text-sm"><label htmlFor={`mosca-${r.label}`}>{r.label}</label><span className="font-mono font-semibold">{r.val} yrs</span></div><input id={`mosca-${r.label}`} type="range" min={0} max={30} value={r.val} onChange={e => r.set(Number(e.target.value))} className="w-full accent-amber-500" /></div>
                    ))}
                  </div>
                  <div className={`mt-4 rounded-lg border p-3 text-sm ${moscaRisk ? "border-red-400/50 bg-red-500/10 text-red-100" : "border-amber-400/50 bg-amber-500/10 text-amber-100"}`}>
                    <strong>{moscaX} + {moscaY} = {moscaX + moscaY} {moscaRisk ? ">" : "≤"} {moscaZ}</strong> — {moscaRisk ? "Risk is live today: harvest-now, decrypt-later means start Phase 1 now and prioritise long-lived confidential assets." : "You still have a window — use it to inventory and pilot properly instead of rushing later."}
                  </div>
                </div>
              </section>
            )}

            {/* ── Roadmap ── */}
            <section id="roadmap" aria-label="Migration roadmap" className="mt-10 scroll-mt-4">
              <p className="text-xs text-[var(--dim)]">Planning <span className="mx-1">/</span> <span className="text-[var(--text)]">Migration Roadmap</span></p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">Migration Roadmap</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">Five-phase transition to quantum-safe cryptography, ordered the way NIST and NSA guidance sequences it.</p>

              <div className={`${panelCls} mt-4 p-4 sm:p-5`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--dim)]">Overall progress</p>
                  <p className="text-3xl font-bold">{roadmapPct}%</p>
                  <p className="text-sm text-[var(--dim)]">{phasesComplete} of 5 phases complete</p>
                  <p className="ml-auto hidden text-right text-xs text-[var(--dim)] sm:block">Inventory-driven · saved as you check<br />Target Dec 2035 (NSM-10)</p>
                  <span className="flex items-center gap-3 text-xs text-[var(--dim)]">
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--accent)]" />Completed</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-200" />Planned</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-zinc-500" />Future</span>
                  </span>
                </div>
                <div className="relative mt-8">
                  <div className="absolute left-0 right-0 top-5 h-[3px] rounded bg-[var(--surface-2)]" aria-hidden="true" />
                  <div className="absolute left-0 top-5 h-[3px] rounded bg-gradient-to-r from-amber-200 via-[var(--accent)] to-amber-600" style={{ width: `${roadmapPct}%` }} aria-hidden="true" />
                  <ol className="relative grid grid-cols-5 gap-1">
                    {PHASES.map((phase, i) => {
                      const doneCount = phase.items.filter((it) => doneSet.has(it.key)).length;
                      const complete = doneCount === phase.items.length;
                      const current = i === currentPhaseIdx;
                      return (
                        <li key={phase.title} className="flex flex-col items-center text-center">
                          {current ? (
                            <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)] shadow-[0_0_24px_rgba(217,169,44,0.45)]"><Shield className="h-5 w-5" /></span>
                          ) : complete ? (
                            <span className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]"><Check className="h-5 w-5" /></span>
                          ) : (
                            <span className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-zinc-500 bg-[var(--surface)] text-zinc-400"><Lock className="h-4 w-4" /></span>
                          )}
                          <span className="mt-2 font-mono text-[11px] text-[var(--accent)]">0{i + 1}</span>
                          <span className="text-[11px] font-semibold leading-tight sm:text-sm">{phase.short}</span>
                          <span className="mt-0.5 hidden text-[11px] text-[var(--dim)] sm:block">{phase.range}</span>
                          <span className={`mt-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${complete ? "border-amber-400/40 bg-amber-500/15 text-amber-200" : current ? "border-amber-400/40 bg-amber-500/10 text-amber-100" : "border-[var(--border)] text-[var(--dim)]"}`}>{complete ? "Completed" : current ? "● In Progress" : "Upcoming"}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
                <div className="mt-6 grid grid-cols-5 gap-1" aria-hidden="true">
                  {PHASES.map((phase, i) => {
                    const doneCount = phase.items.filter((it) => doneSet.has(it.key)).length;
                    const pct = Math.round((doneCount / phase.items.length) * 100);
                    return <div key={phase.title} className="h-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className={`h-full rounded-full ${i <= (currentPhaseIdx < 0 ? 4 : currentPhaseIdx) ? "bg-gradient-to-r from-amber-200 to-[var(--accent)]" : "bg-zinc-600"}`} style={{ width: `${pct}%` }} /></div>;
                  })}
                </div>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
                {/* Checklist panel */}
                <div className={`${panelCls} overflow-hidden`}>
                  <div className="flex flex-wrap items-center gap-3 px-4 pt-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/10 text-[var(--accent)]"><List className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">{shownPhase.title}</h3>
                      <p className="text-xs text-[var(--dim)]">Checklist for this phase · {shownDone} of {shownPhase.items.length} tasks done — progress is saved</p>
                    </div>
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      <div className="flex rounded-lg border border-[var(--border)] p-0.5" role="tablist" aria-label="Checklist filter">
                        {([["all", "All"], ["done", "Completed"], ["remaining", "Remaining"]] as const).map(([v, l]) => (
                          <button key={v} type="button" role="tab" aria-selected={checkFilter === v} onClick={() => setCheckFilter(v)} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${checkFilter === v ? "bg-[var(--surface-2)] text-[var(--text)]" : "text-[var(--dim)]"}`}>{l}</button>
                        ))}
                      </div>
                      <label className="sr-only" htmlFor="phase-pick">Phase</label>
                      <select id="phase-pick" className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm" value={shownPhaseIdx} onChange={e => setCheckPhase(Number(e.target.value))}>
                        {PHASES.map((p, i) => <option key={p.title} value={i}>{p.short}</option>)}
                      </select>
                    </div>
                  </div>
                  <p className="px-4 pt-2 text-sm text-[var(--dim)]">{shownPhase.blurb}</p>
                  <div className="flex items-center gap-3 px-4 pt-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" style={{ width: `${shownPhase.items.length ? Math.round((shownDone / shownPhase.items.length) * 100) : 0}%` }} /></div>
                    <span className="font-mono text-sm font-semibold text-[var(--accent)]">{shownPhase.items.length ? Math.round((shownDone / shownPhase.items.length) * 100) : 0}%</span>
                  </div>
                  <ul className="mt-2 divide-y divide-[var(--border)]">
                    {shownItems.map((item) => {
                      const done = doneSet.has(item.key);
                      return (
                        <li key={item.key}>
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-[var(--surface-2)]/50">
                            <input type="checkbox" className="h-5 w-5 shrink-0 accent-amber-500" checked={done} onChange={(e) => toggle.mutate({ itemKey: item.key, done: e.target.checked })} aria-label={item.label} />
                            <span className="min-w-0 flex-1">
                              <span className={`block text-sm ${done ? "text-[var(--dim)] line-through" : ""}`}>{item.label}</span>
                              <span className="block text-xs text-[var(--dim)]">{item.meta}</span>
                            </span>
                            <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${done ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200" : "border-amber-400/30 bg-amber-500/10 text-amber-200"}`}>{done ? "Completed" : "Remaining"}</span>
                          </label>
                        </li>
                      );
                    })}
                    {shownItems.length === 0 && <li className="px-4 py-4 text-sm text-[var(--dim)]">Nothing in this filter for this phase.</li>}
                  </ul>
                  <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] px-4 py-3">
                    {PHASES.map((p, i) => {
                      const d = p.items.filter(it => doneSet.has(it.key)).length;
                      return <button key={p.title} type="button" onClick={() => setCheckPhase(i)} className={`rounded-full border px-2.5 py-1 text-[11px] ${i === shownPhaseIdx ? "border-amber-400/50 bg-amber-500/15 text-amber-100" : "border-[var(--border)] text-[var(--dim)]"}`}>{p.short} · {d}/{p.items.length}</button>;
                    })}
                  </div>
                </div>

                {/* Long-term outlook */}
                <div className={`${panelCls} flex flex-col p-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <div><h3 className="font-semibold">Long-Term Outlook</h3><p className="text-xs text-[var(--dim)]">Key milestones through 2035</p></div>
                    <span className="flex items-center gap-2.5 text-[10px] text-[var(--dim)]"><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />Done</span><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-200" />Planned</span><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />Future</span></span>
                  </div>
                  <ol className="relative mt-4 flex-1 space-y-5 border-l border-[var(--border)] pl-5">
                    {OUTLOOK.map((o) => (
                      <li key={o.year} className="relative">
                        <span className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full ${o.state === "current" ? "bg-[var(--accent)] shadow-[0_0_10px_rgba(217,169,44,0.7)] ring-4 ring-amber-500/20" : o.state === "target" ? "bg-zinc-300" : "bg-zinc-500"}`} aria-hidden="true" />
                        <p className="font-mono text-sm font-bold">{o.year} {o.state === "current" && <span className="ml-1 rounded-full bg-amber-500/20 px-2 py-0.5 align-middle font-sans text-[10px] font-semibold text-amber-200">Current year</span>}</p>
                        <p className="text-sm font-medium leading-snug">{o.title}</p>
                        <p className="text-xs text-[var(--dim)]">{o.detail}</p>
                        {o.state === "target" && <span className="mt-1 inline-block rounded-full border border-amber-400/40 px-2 py-0.5 text-[10px] font-semibold text-amber-200">2035 Target</span>}
                      </li>
                    ))}
                  </ol>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--dim)]">
                    <span>Next review: after Phase {Math.max(1, (currentPhaseIdx < 0 ? 5 : currentPhaseIdx + 1))} completes</span>
                    <button type="button" onClick={() => navTo("compliance")} className="font-medium text-[var(--accent)]">View full timeline →</button>
                  </div>
                </div>
              </div>
            </section>

            {/* ── Algorithms lab ── */}
            <section id="algorithms" aria-label="Quantum algorithms lab" className="mt-12 scroll-mt-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold sm:text-3xl">Quantum Algorithms Lab</h2>
                  <p className="mt-1 text-sm text-[var(--dim)]">Design, simulate and evaluate quantum algorithms for cryptographic research.</p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <label className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                    <span className="sr-only">Search algorithms</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dim)]" />
                    <input value={labSearch} onChange={e => setLabSearch(e.target.value)} placeholder="Search algorithms…" className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--accent)]" />
                  </label>
                  <span className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"><Atom className="h-4 w-4 text-[var(--accent)]" /> Simulator <ChevronDown className="h-4 w-4 text-[var(--dim)]" /></span>
                  <button type="button" onClick={() => setOpenLab("Shor's Factoring")} className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-300 to-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]"><Plus className="h-4 w-4" /> New Experiment</button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <p className="flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> All systems operational</p>
                <p className="text-xs text-[var(--dim)]">Simulator first — Qiskit Aer on your own machine · no IBM Quantum account, no real hardware</p>
                <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm" role="tablist" aria-label="Algorithm category">
                    {["All", "Cryptography", "Search", "Randomness", "Optimization"].map(c => (
                      <button key={c} type="button" role="tab" aria-selected={labCat === c} onClick={() => setLabCat(c)} className={`border-b-2 pb-1 ${labCat === c ? "border-[var(--accent)] font-semibold text-[var(--text)]" : "border-transparent text-[var(--dim)] hover:text-[var(--text)]"}`}>{c}</button>
                    ))}
                  </div>
                  <span className="ml-3 flex rounded-lg border border-[var(--border)] p-0.5">
                    <button type="button" aria-label="Grid view" aria-pressed={labView === "grid"} onClick={() => setLabView("grid")} className={`rounded-md p-1.5 ${labView === "grid" ? "bg-[var(--surface-2)] text-[var(--accent)]" : "text-[var(--dim)]"}`}><LayoutGrid className="h-4 w-4" /></button>
                    <button type="button" aria-label="List view" aria-pressed={labView === "list"} onClick={() => setLabView("list")} className={`rounded-md p-1.5 ${labView === "list" ? "bg-[var(--surface-2)] text-[var(--accent)]" : "text-[var(--dim)]"}`}><List className="h-4 w-4" /></button>
                  </span>
                </div>
              </div>

              <div className={`mt-4 grid gap-4 ${labView === "grid" ? "md:grid-cols-2 xl:grid-cols-3" : ""}`}>
                {labFiltered.map((algo) => {
                  const Icon = LAB_ICONS[algo.name] ?? Atom;
                  const open = openLab === algo.name;
                  return (
                    <article key={algo.name} className={`${panelCls} relative flex flex-col overflow-hidden`}>
                      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-200 via-[var(--accent)] to-transparent" aria-hidden="true" />
                      <div className="flex items-start gap-3 px-4 pt-4">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-[var(--accent)]"><Icon className="h-5 w-5" /></span>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold leading-tight">{algo.name}</h3>
                          <p className="truncate text-xs text-[var(--dim)]">{algo.sub}</p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${algo.tagClass}`}>{algo.tag}</span>
                      </div>
                      <LabVisual kind={algo.visual} name={algo.name} />
                      <div className="mt-auto flex items-stretch border-t border-[var(--border)] text-xs">
                        {algo.stats.map((s, i) => (
                          <span key={s} className={`flex-1 px-3 py-2.5 text-[var(--dim)] ${i > 0 ? "border-l border-[var(--border)]" : ""}`}>{s}</span>
                        ))}
                        <button type="button" onClick={() => setOpenLab(open ? null : algo.name)} aria-expanded={open} className="shrink-0 px-3 py-2.5 font-semibold text-[var(--accent)]">Open →</button>
                      </div>
                      {open && (
                        <div className="border-t border-[var(--border)] bg-[var(--surface-2)]/40 px-4 py-3">
                          <p className="text-sm">{algo.does}</p>
                          <p className="mt-2 text-sm text-[var(--dim)]">{algo.effect}</p>
                          <p className="mt-3 text-sm"><span className="font-medium text-[var(--accent)]">Try it in a simulator: </span>{algo.tryIt}</p>
                          {algo.snippet && <pre className="mt-3 overflow-x-auto rounded-lg bg-[var(--surface-2)] p-3 font-[family-name:var(--font-mono)] text-xs leading-relaxed">{algo.snippet}</pre>}
                          {algo.caveat && <p className="mt-3 text-xs text-[var(--dim)]">{algo.caveat}</p>}
                        </div>
                      )}
                    </article>
                  );
                })}
                {labFiltered.length === 0 && <p className="text-sm text-[var(--dim)]">No algorithms match that search or category.</p>}
              </div>
              <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[var(--dim)]"><span>{LAB.length} algorithms · simulator sketches included</span><span>Backend: AerSimulator · 1024 shots</span><span className="ml-auto">Quantum Lab</span></p>
            </section>

            {/* ── Standards & deadlines ── */}
            <section id="compliance" aria-label="Standards and deadlines reference" className="mt-12 scroll-mt-4">
              <h2 className="text-xl font-semibold">Standards &amp; deadlines</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">The destination algorithms and the clock. CNSA 2.0 dates bind US National Security Systems; treat them as the planning yardstick even for private systems.</p>

              <h3 className="mt-5 font-semibold">NIST post-quantum standards</h3>
              <div className="mt-2 overflow-x-auto rounded-[var(--radius)] border border-[var(--border)]">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-[var(--surface-2)] text-[var(--dim)]">
                    <tr><th className="px-3 py-2 font-medium">Standard</th><th className="px-3 py-2 font-medium">Algorithm</th><th className="px-3 py-2 font-medium">Job</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 font-medium">Notes</th></tr>
                  </thead>
                  <tbody>
                    {STANDARDS.map((s) => (
                      <tr key={s.name} className="border-t border-[var(--border)] bg-[var(--surface)]">
                        <td className="px-3 py-2 font-[family-name:var(--font-mono)]">{s.fips}</td>
                        <td className="px-3 py-2 font-[family-name:var(--font-mono)] font-medium">{s.name}</td>
                        <td className="px-3 py-2">{s.job}</td>
                        <td className="px-3 py-2">{s.status}</td>
                        <td className="px-3 py-2 text-[var(--dim)]">{s.basedOn} — {s.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-[var(--dim)]">Source: <a href={NIST_URL} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline">NIST, “NIST Releases First 3 Finalized Post-Quantum Encryption Standards” (Aug 13, 2024)</a></p>

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div>
                  <h3 className="font-semibold">What breaks, what holds</h3>
                  <div className="mt-2 overflow-x-auto rounded-[var(--radius)] border border-[var(--border)]">
                    <table className="w-full min-w-[420px] text-left text-sm">
                      <thead className="bg-[var(--surface-2)] text-[var(--dim)]"><tr><th className="px-3 py-2 font-medium">Algorithm</th><th className="px-3 py-2 font-medium">Attack</th><th className="px-3 py-2 font-medium">Verdict</th><th className="px-3 py-2 font-medium">Why</th></tr></thead>
                      <tbody>
                        {ALG_RISK.map((r) => (
                          <tr key={r.alg} className="border-t border-[var(--border)] bg-[var(--surface)]">
                            <td className="px-3 py-2 font-[family-name:var(--font-mono)]">{r.alg}</td><td className="px-3 py-2">{r.attack}</td><td className="px-3 py-2 font-medium">{r.verdict}</td><td className="px-3 py-2 text-[var(--dim)]">{r.detail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold">CNSA 2.0 transition timeline (NSA)</h3>
                  <div className="mt-2 overflow-x-auto rounded-[var(--radius)] border border-[var(--border)]">
                    <table className="w-full min-w-[420px] text-left text-sm">
                      <thead className="bg-[var(--surface-2)] text-[var(--dim)]"><tr><th className="px-3 py-2 font-medium">System type</th><th className="px-3 py-2 font-medium">Prefer by</th><th className="px-3 py-2 font-medium">Exclusive by</th></tr></thead>
                      <tbody>
                        {CNSA_TIMELINE.map((r) => (
                          <tr key={r.system} className="border-t border-[var(--border)] bg-[var(--surface)]">
                            <td className="px-3 py-2">{r.system}</td><td className="px-3 py-2 font-[family-name:var(--font-mono)]">{r.prefer}</td><td className="px-3 py-2 font-[family-name:var(--font-mono)]">{r.exclusive}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {KEY_DATES.map((d) => (
                      <li key={d.date} className="flex gap-3 text-sm"><span className="shrink-0 font-[family-name:var(--font-mono)] font-medium text-[var(--accent)]">{d.date}</span><span className="text-[var(--dim)]">{d.what}</span></li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-[var(--dim)]">CNSA 2.0 suite: ML-KEM-1024, ML-DSA-87, AES-256, SHA-384/512, plus LMS / XMSS for software and firmware signing. Sources: NSA CNSA 2.0 advisory (Sep 2022), CNSSP 15 (Mar 2025), NIST IR 8547.</p>
                </div>
              </div>
            </section>

            {/* ── Expected features ── */}
            <section aria-label="Expected features and roadmap" className="mt-12">
              <h2 className="text-xl font-semibold">What you'd expect in this tool — built &amp; roadmap</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">The features a quantum-safe migration planner is expected to ship with. Live items work above; roadmap items are labelled honestly, not faked.</p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {EXPECTED_FEATURES.map(f => (
                  <article key={f.title} className={`${panelCls} p-4`}>
                    <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{f.title}</h3><span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${f.status.startsWith("Live") ? "border-amber-400/40 bg-amber-500/15 text-amber-200" : "border-zinc-400/40 bg-zinc-500/15 text-zinc-200"}`}>{f.status}</span></div>
                    <p className="mt-1 text-sm text-[var(--dim)]">{f.desc}</p>
                  </article>
                ))}
              </div>
            </section>

            {/* ── Reports ── */}
            <section id="reports" aria-label="Reports" className="mt-12 scroll-mt-4">
              <p className="text-xs text-[var(--dim)]">Planning <span className="mx-1">/</span> <span className="text-[var(--text)]">Reports</span></p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">Reports</h2>
              <p className="mt-1 max-w-2xl text-sm text-[var(--dim)]">Generated live from your inventory and roadmap checklist — every number below is computed from the assets and steps above, as of {reportDate}.{demoCount ? ` Includes ${demoCount} sample assets.` : ""}</p>

              {assets.length === 0 ? (
                <div className={`${panelCls} mt-4 p-5 text-center`}>
                  <p className="mx-auto max-w-lg text-sm text-[var(--dim)]">No report yet — reports are built from your inventory. Load the sample inventory to see a full report, or add your own assets first.</p>
                  <button type="button" onClick={() => loadDemo.mutate()} disabled={loadDemo.isPending} className="mt-3 rounded-lg border border-amber-400/50 px-3.5 py-2 text-sm font-medium text-amber-200 disabled:opacity-50">{loadDemo.isPending ? "Loading samples…" : "Load sample inventory"}</button>
                </div>
              ) : (
                <>
                  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {/* Executive risk summary */}
                    <div className={`${panelCls} p-4 sm:p-5`}>
                      <div className="flex items-start justify-between gap-2">
                        <div><h3 className="font-semibold">Executive risk summary</h3><p className="text-xs text-[var(--dim)]">{assets.length} assets · {exposed.length} quantum-exposed · {migrated.length} migrated</p></div>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/10 text-[var(--accent)]"><ShieldAlert className="h-4.5 w-4.5" /></span>
                      </div>
                      <h4 className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-[var(--dim)]">By quantum risk</h4>
                      <ul className="mt-2 space-y-2">
                        {riskCounts.map(r => (
                          <li key={r.risk} className="flex items-center gap-3 text-sm">
                            <span className="w-20 shrink-0 capitalize text-[var(--dim)]">{r.risk}</span>
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="block h-full rounded-full" style={{ width: `${assets.length ? (r.count / assets.length) * 100 : 0}%`, backgroundColor: RISK_COLORS[r.risk] }} /></span>
                            <span className="w-8 shrink-0 text-right font-semibold">{r.count}</span>
                          </li>
                        ))}
                      </ul>
                      <h4 className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-[var(--dim)]">By migration status</h4>
                      <ul className="mt-2 space-y-2">
                        {statusCounts.map(s => (
                          <li key={s.status} className="flex items-center gap-3 text-sm">
                            <span className="flex w-28 shrink-0 items-center gap-2 text-[var(--dim)]"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: STATUS_DOT[s.status] }} />{s.label}</span>
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="block h-full rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" style={{ width: `${assets.length ? (s.count / assets.length) * 100 : 0}%` }} /></span>
                            <span className="w-8 shrink-0 text-right font-semibold">{s.count}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Migration progress report */}
                    <div className={`${panelCls} p-4 sm:p-5`}>
                      <div className="flex items-start justify-between gap-2">
                        <div><h3 className="font-semibold">Migration progress</h3><p className="text-xs text-[var(--dim)]">{doneSet.size} of {totalSteps} roadmap steps · {phasesComplete} of {PHASES.length} phases complete</p></div>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/10 text-[var(--accent)]"><RefreshCw className="h-4.5 w-4.5" /></span>
                      </div>
                      <div className="mt-4 flex items-center gap-4">
                        <Gauge pct={roadmapPct} />
                        <div className="min-w-0">
                          <p className="text-2xl font-bold">{roadmapPct}% complete</p>
                          <p className="text-xs text-[var(--dim)]">{currentPhaseIdx >= 0 ? `Currently in ${PHASES[currentPhaseIdx]?.title ?? ""}` : "All phases complete"} · {migratedOrProgress} of {assets.length} assets migrated or in progress</p>
                        </div>
                      </div>
                      <ul className="mt-4 space-y-2.5">
                        {PHASES.map((phase) => {
                          const done = phase.items.filter(it => doneSet.has(it.key)).length;
                          const pct = Math.round((done / phase.items.length) * 100);
                          return (
                            <li key={phase.title} className="flex items-center gap-3 text-sm">
                              <span className="w-32 shrink-0 truncate text-[var(--dim)]">{phase.short}</span>
                              <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="block h-full rounded-full bg-gradient-to-r from-amber-200 to-[var(--accent)]" style={{ width: `${pct}%` }} /></span>
                              <span className="w-12 shrink-0 text-right font-mono text-xs">{done}/{phase.items.length}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>

                  {/* Harvest-now, decrypt-later */}
                  <div className={`${panelCls} mt-4 border-red-400/25 p-4 sm:p-5`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold">Harvest-now, decrypt-later exposure</h3>
                        <p className="mt-0.5 max-w-2xl text-xs text-[var(--dim)]">Quantum-vulnerable assets whose data must stay secret 10+ years — traffic recorded today can be decrypted once a cryptographically relevant quantum computer exists. These migrate first.</p>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${hndlAssets.length ? "border-red-400/40 bg-red-500/15 text-red-300" : "border-[var(--border)] text-[var(--dim)]"}`}>{hndlAssets.length} asset{hndlAssets.length === 1 ? "" : "s"}</span>
                    </div>
                    {hndlAssets.length === 0 ? (
                      <p className="mt-3 text-sm text-[var(--dim)]">None identified — no unmigrated critical or high-risk asset carries a 10+ year secrecy requirement.</p>
                    ) : (
                      <ul className="mt-3 divide-y divide-[var(--border)]">
                        {hndlAssets.map(a => (
                          <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${RISK_STYLE[a.risk]}`}><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: RISK_BAR[a.risk] }} />{a.risk}</span>
                            <span className="min-w-0 font-medium">{a.name}{a.isDemo && <span className="ml-1.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200">Sample</span>}</span>
                            <span className="font-[family-name:var(--font-mono)] text-xs text-[var(--dim)]">{a.algorithm}{a.keySize ? ` ${a.keySize}` : ""}</span>
                            <span className="text-xs text-[var(--dim)]">Secret for {a.retentionYears} yrs · {a.sensitivity} · {a.owner ?? "Unassigned"}</span>
                            <span className="ml-auto text-xs text-[var(--accent)]">→ {a.targetAlgorithm ?? a.recommendation}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Downloads */}
                  <div className={`${panelCls} mt-4 flex flex-wrap items-center gap-2 p-4`}>
                    <span className="flex items-center gap-2 text-sm font-medium"><FileText className="h-4.5 w-4.5 text-[var(--accent)]" /> Take this report with you</span>
                    <div className="flex flex-wrap gap-2 sm:ml-auto">
                      <button type="button" onClick={() => download("quantum-migration-report.md", buildReport(), "text/markdown")} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-300 to-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]"><Download className="h-4 w-4" /> Download report (.md)</button>
                      <button type="button" onClick={() => exportCSV(assets)} className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-sm">Inventory CSV</button>
                      <button type="button" onClick={() => exportCBOM(assets)} className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-sm">CBOM (JSON)</button>
                    </div>
                    <p className="w-full text-xs text-[var(--dim)]">The markdown report prints cleanly from any markdown viewer and includes the full asset table, per-phase checklist state, and the risk method.</p>
                  </div>
                </>
              )}
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon, pill, pillClass, sparkData, color, dot }: { label: string; value: string; sub: string; icon: ReactNode; pill: string; pillClass?: string; sparkData: { i: number; v: number }[]; color: string; dot?: boolean }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
      <div className="px-4 pt-4">
        <div className="flex items-start justify-between gap-2">
          <span className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/10 text-[var(--accent)]">{icon}</span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--dim)]">{label}</span>
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pillClass ?? "bg-[var(--surface-2)] text-[var(--dim)]"}`}>{pill}</span>
        </div>
        <p className="mt-2.5 flex items-center gap-2 text-4xl font-bold">{value}{dot && <span className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(220,38,38,0.8)]" aria-hidden="true" />}</p>
        <p className="mt-0.5 text-xs text-[var(--dim)]">{sub}</p>
      </div>
      <div className="mt-2 h-12" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sparkData} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
            <defs><linearGradient id={`spark-${label}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0.02} /></linearGradient></defs>
            <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={`url(#spark-${label})`} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Gauge({ pct }: { pct: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[76px] w-[76px] shrink-0" role="img" aria-label={`Roadmap ${pct}% complete`}>
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="7" />
        <circle cx="38" cy="38" r={r} fill="none" stroke="#d9a92c" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-[var(--accent)]">{pct}%</span>
    </div>
  );
}

// Textbook BB84 error rates: ~1% on a clean link, ~25% under intercept-resend.
// Above ~11% QBER the key is thrown away.
function QberMini() {
  return (
    <svg viewBox="0 0 160 64" className="h-16 w-full bg-[#0a0a0c]" role="img" aria-label="BB84 error rate: about 1% with no eavesdropper, about 25% with an intercept-resend eavesdropper, above the 11% abort line">
      <line x1="30" y1="54" x2="152" y2="54" stroke="#3a382f" />
      <line x1="30" y1="37" x2="152" y2="37" stroke="#a3a099" strokeDasharray="3 3" />
      <text x="74" y="34" fill="#a3a099" fontSize="7">abort 11%</text>
      <rect x="44" y="52.5" width="26" height="1.5" fill="#8a6d1c" />
      <rect x="114" y="15" width="26" height="39" rx="2" fill="rgba(217,169,44,0.18)" stroke="#d9a92c" strokeWidth="1.2" />
      <text x="57" y="48" fill="#e8cf7a" fontSize="8" textAnchor="middle">1%</text>
      <text x="127" y="11" fill="#e8cf7a" fontSize="8" textAnchor="middle">25%</text>
      <text x="57" y="62" fill="#a3a099" fontSize="7" textAnchor="middle">clean</text>
      <text x="127" y="62" fill="#a3a099" fontSize="7" textAnchor="middle">Eve</text>
      <text x="4" y="10" fill="#a3a099" fontSize="7" fontStyle="italic">QBER</text>
    </svg>
  );
}

// Live from the inventory: still to do → in progress → quantum-safe.
function CrossingMini({ todo, moving, safe }: { todo: number; moving: number; safe: number }) {
  const total = todo + moving + safe;
  const w = 136;
  const seg = (n: number) => (total ? (n / total) * w : 0);
  const stages: [string, number, number][] = [["To do", todo, 26], ["Moving", moving, 80], ["Safe", safe, 134]];
  return (
    <svg viewBox="0 0 160 64" className="h-16 w-full bg-[#0a0a0c]" role="img" aria-label={total ? `Migration: ${todo} to do, ${moving} in progress, ${safe} quantum-safe` : "Migration flow: add assets to see it fill in"}>
      <line x1="26" y1="22" x2="134" y2="22" stroke="#3a382f" />
      <path d="M26,22 L128,22" fill="none" stroke="#8a6d1c" strokeDasharray="2 4" />
      <path d="M126,18.5 L133,22 L126,25.5" fill="none" stroke="#d9a92c" strokeWidth="1.1" />
      {stages.map(([label, n, x], i) => (
        <g key={label}>
          <circle cx={x} cy="22" r="9" fill={i === 2 && n > 0 ? "#d9a92c" : "#141416"} stroke={i === 0 ? "#8a6d1c" : "#d9a92c"} strokeWidth="1.3" />
          <text x={x} y="25" fill={i === 2 && n > 0 ? "#141416" : "#f5f1e6"} fontSize="8" textAnchor="middle">{total ? n : "–"}</text>
          <text x={x} y="42" fill="#a3a099" fontSize="7" textAnchor="middle">{label}</text>
        </g>
      ))}
      <rect x="12" y="50" width={w} height="5" rx="2.5" fill="#1c1b19" />
      {total > 0 && <>
        <rect x="12" y="50" width={seg(todo)} height="5" fill="#5c564a" />
        <rect x={12 + seg(todo)} y="50" width={seg(moving)} height="5" fill="#8a6d1c" />
        <rect x={12 + seg(todo) + seg(moving)} y="50" width={seg(safe)} height="5" fill="#d9a92c" />
      </>}
    </svg>
  );
}

function LabVisual({ kind, name }: { kind: LabAlgo["visual"]; name: string }) {
  const common = "mt-3 h-40 border-y border-[var(--border)] bg-[#0a0a0c]";
  if (kind === "qkd") {
    const photons: [number, string, string][] = [[92, "+", "v"], [124, "×", "d1"], [156, "+", "h"], [188, "×", "d2"], [220, "+", "v"]];
    const pol = (x: number, y: number, k: string) =>
      k === "v" ? `M${x},${y - 6} L${x},${y + 6}` : k === "h" ? `M${x - 6},${y} L${x + 6},${y}` : k === "d1" ? `M${x - 4.5},${y + 4.5} L${x + 4.5},${y - 4.5}` : `M${x - 4.5},${y - 4.5} L${x + 4.5},${y + 4.5}`;
    return (
      <svg viewBox="0 0 320 150" className={common} role="img" aria-label={`BB84 key exchange: Alice sends polarized photons to Bob over a quantum channel for ${name}`}>
        <g fill="#141416" stroke="#d9a92c" strokeWidth="1.5">
          <rect x="18" y="44" width="44" height="44" rx="8" />
          <rect x="258" y="44" width="44" height="44" rx="8" />
        </g>
        <text x="40" y="71" fill="#f5f1e6" fontSize="12" textAnchor="middle">A</text>
        <text x="280" y="71" fill="#f5f1e6" fontSize="12" textAnchor="middle">B</text>
        <line x1="62" y1="66" x2="258" y2="66" stroke="#3a382f" strokeWidth="1" />
        <path d="M62,66 L248,66" fill="none" stroke="#8a6d1c" strokeWidth="1" strokeDasharray="2 5" />
        <path d="M250,62 L258,66 L250,70" fill="none" stroke="#d9a92c" strokeWidth="1.2" />
        {photons.map(([x, b, k], i) => (
          <g key={x}>
            <circle cx={x} cy="66" r="10" fill="#0a0a0c" stroke={i === 2 ? "#d9a92c" : "#8a6d1c"} strokeWidth="1.2" />
            <path d={pol(x, 66, k)} stroke="#e8cf7a" strokeWidth="1.6" strokeLinecap="round" />
            <text x={x} y="38" fill="#a3a099" fontSize="10" textAnchor="middle">{b}</text>
          </g>
        ))}
        <text x="156" y="22" fill="#a3a099" fontSize="10" fontStyle="italic" textAnchor="middle">bases</text>
        <path d="M156,88 L156,100" stroke="#5c564a" strokeDasharray="2 3" />
        <g fontFamily="monospace" fontSize="11" textAnchor="middle">
          {["1", "0", "1", "1", "0"].map((bit, i) => <text key={i} x={92 + i * 32} y="116" fill={i === 1 ? "#5c564a" : "#e8cf7a"}>{bit}</text>)}
        </g>
        <text x="156" y="132" fill="#a3a099" fontSize="10" fontStyle="italic" textAnchor="middle">sifted key</text>
        <text x="12" y="142" fill="#a3a099" fontSize="10">Alice · Basis 0 / 1</text>
        <text x="308" y="142" fill="#a3a099" fontSize="10" textAnchor="end">Bob · Basis 0 / 1</text>
      </svg>
    );
  }
  if (kind === "mesh") {
    const nodes: [number, number, boolean][] = [[34, 40, true], [92, 30, false], [124, 80, false], [86, 122, false], [30, 104, true], [62, 74, true]];
    const edges: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [5, 0], [5, 1], [5, 3], [5, 4], [2, 5]];
    return (
      <svg viewBox="0 0 320 150" className={common} role="img" aria-label={`Max-Cut graph and cost landscape with the global minimum marked for ${name}`}>
        {edges.map(([a, b]) => {
          const cut = nodes[a][2] !== nodes[b][2];
          return <line key={`${a}-${b}`} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} stroke={cut ? "#d9a92c" : "#3a382f"} strokeWidth={cut ? 1.4 : 1} />;
        })}
        <path d="M74,12 C66,46 84,70 76,100 C72,116 70,128 66,142" fill="none" stroke="#f5f1e6" strokeWidth="1.2" strokeDasharray="1 5" strokeLinecap="round" />
        {nodes.map(([x, y, side], i) => <circle key={i} cx={x} cy={y} r="7" fill={side ? "#d9a92c" : "#141416"} stroke="#d9a92c" strokeWidth="1.5" />)}
        <text x="14" y="18" fill="#a3a099" fontSize="10" fontStyle="italic">Max-Cut</text>
        <line x1="168" y1="20" x2="168" y2="136" stroke="#3a382f" />
        <line x1="168" y1="136" x2="310" y2="136" stroke="#3a382f" />
        <path d="M172,40 C186,70 196,92 208,88 C220,84 224,60 236,66 C250,74 254,118 266,120 C278,122 284,80 306,48 L306,136 L172,136 Z" fill="rgba(217,169,44,0.10)" />
        <path d="M172,40 C186,70 196,92 208,88 C220,84 224,60 236,66 C250,74 254,118 266,120 C278,122 284,80 306,48" fill="none" stroke="#d9a92c" strokeWidth="2" />
        <circle cx="266" cy="120" r="4.5" fill="#d9a92c" /><circle cx="266" cy="120" r="10" fill="none" stroke="#d9a92c" opacity="0.5" />
        <line x1="266" y1="108" x2="266" y2="30" stroke="#a3a099" strokeDasharray="3 4" />
        <text x="262" y="24" fill="#e8cf7a" fontSize="10" textAnchor="end">Global minimum</text>
        <text x="176" y="148" fill="#a3a099" fontSize="10" fontStyle="italic">γ, β</text>
      </svg>
    );
  }
  if (kind === "circuit") {
    return (
      <svg viewBox="0 0 320 150" className={common} role="img" aria-label={`Circuit diagram for ${name}`}>
        {[22, 52, 82, 112, 136].map((y, i) => (<g key={y}><text x="8" y={y + 4} fill="#a3a099" fontSize="10" fontFamily="monospace">q{i}</text><line x1="30" y1={y} x2="290" y2={y} stroke="#3a382f" strokeWidth="1" /><circle cx="302" cy={y} r="6" fill="none" stroke="#a3a099" /><text x="299" y={y + 3} fill="#a3a099" fontSize="7">M</text></g>))}
        <g fill="#141416" stroke="#d9a92c" fontSize="9" textAnchor="middle">
          <rect x="70" y="12" width="20" height="20" rx="3" /><text x="80" y="26" fill="#f5f1e6">H</text>
          <rect x="150" y="12" width="20" height="20" rx="3" /><text x="160" y="26" fill="#f5f1e6">H</text>
          <rect x="225" y="12" width="20" height="20" rx="3" /><text x="235" y="26" fill="#f5f1e6">H</text>
          <rect x="70" y="102" width="20" height="20" rx="3" /><text x="80" y="116" fill="#f5f1e6">H</text>
          <rect x="150" y="102" width="20" height="20" rx="3" /><text x="160" y="116" fill="#f5f1e6">H</text>
        </g>
        <g fill="#1a1405" stroke="#8a6d1c" fontSize="8" textAnchor="middle">
          <rect x="112" y="42" width="24" height="20" rx="3" /><text x="124" y="56" fill="#e8cf7a">Uₙ</text>
          <rect x="185" y="42" width="24" height="20" rx="3" /><text x="197" y="56" fill="#e8cf7a">Uₙ</text>
          <rect x="225" y="42" width="24" height="20" rx="3" /><text x="237" y="56" fill="#e8cf7a">Uₙ</text>
          <rect x="185" y="102" width="24" height="20" rx="3" /><text x="197" y="116" fill="#e8cf7a">Uₙ</text>
          <rect x="218" y="72" width="34" height="20" rx="3" /><text x="235" y="86" fill="#e8cf7a">QFT</text>
          <rect x="218" y="126" width="34" height="18" rx="3" /><text x="235" y="139" fill="#e8cf7a">QFT</text>
        </g>
        <text x="34" y="146" fill="#a3a099" fontSize="10" fontStyle="italic">N = 15</text>
        <text x="110" y="146" fill="#a3a099" fontSize="10" fontStyle="italic">a = 7</text>
      </svg>
    );
  }
  if (kind === "wave") {
    return (
      <svg viewBox="0 0 320 150" className={common} role="img" aria-label={`Amplitude wave for ${name}`}>
        <path d="M0,95 C40,60 70,120 110,88 C150,56 175,30 205,32 C235,34 250,90 285,92 C300,93 312,88 320,84 L320,150 L0,150 Z" fill="rgba(217,169,44,0.14)" />
        <path d="M0,95 C40,60 70,120 110,88 C150,56 175,30 205,32 C235,34 250,90 285,92 C300,93 312,88 320,84" fill="none" stroke="#d9a92c" strokeWidth="2" />
        <path d="M0,105 C50,85 90,118 140,100 C190,82 240,108 320,100" fill="none" stroke="#6b675c" strokeWidth="1.2" strokeDasharray="0" opacity="0.7" />
        <line x1="205" y1="18" x2="205" y2="140" stroke="#a3a099" strokeDasharray="3 4" />
        <text x="216" y="26" fill="#e8cf7a" fontSize="10">Target</text>
        <text x="130" y="60" fill="#a3a099" fontSize="11" fontStyle="italic">√(1/λ) iterations</text>
        <text x="10" y="70" fill="#a3a099" fontSize="13">|⟩</text>
      </svg>
    );
  }
  if (kind === "dice") {
    return (
      <svg viewBox="0 0 320 150" className={common} role="img" aria-label={`Randomness visual for ${name}`}>
        <g transform="rotate(-12 90 78)"><rect x="48" y="36" width="84" height="84" rx="16" fill="#141416" stroke="#d9a92c" strokeWidth="1.5" />
          {[[70, 58], [90, 58], [110, 58], [70, 98], [90, 78], [110, 98]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill="#e8cf7a" opacity="0.9" />)}
        </g>
        <g>
          {[26, 44, 62, 88, 70, 52, 38, 28, 20].map((h, i) => <rect key={i} x={185 + i * 13} y={128 - h} width="8" height={h} fill={i === 3 ? "#d9a92c" : "#5c564a"} rx="1" />)}
          <path d="M180,128 C210,60 240,52 268,74 C288,90 296,112 302,128" fill="none" stroke="#a3a099" strokeWidth="1.2" />
          <text x="222" y="34" fill="#a3a099" fontSize="10">Uniform</text>
        </g>
      </svg>
    );
  }
  // contour
  return (
    <svg viewBox="0 0 320 150" className={common} role="img" aria-label={`Energy landscape contours for ${name}`}>
      {[64, 52, 40, 28, 17].map((r, i) => <ellipse key={r} cx="205" cy="82" rx={r * 1.9} ry={r} fill="none" stroke={i % 2 ? "#5c564a" : "#8a6d1c"} strokeWidth="1.1" opacity={0.55 + i * 0.09} transform={`rotate(-14 205 82)`} />)}
      <path d="M60,26 C110,44 150,58 182,70 C196,76 204,80 210,84" fill="none" stroke="#f5f1e6" strokeWidth="1.6" strokeDasharray="1 6" strokeLinecap="round" />
      <circle cx="212" cy="86" r="5" fill="#d9a92c" /><circle cx="212" cy="86" r="11" fill="none" stroke="#d9a92c" opacity="0.5" />
      <text x="238" y="52" fill="#e8cf7a" fontSize="11" fontStyle="italic">E₀ = −1.137</text>
      <text x="52" y="128" fill="#a3a099" fontSize="11" fontStyle="italic">θ₁, θ₂</text>
    </svg>
  );
}
