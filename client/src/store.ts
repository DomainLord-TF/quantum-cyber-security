// Local data layer for the standalone build.
//
// In the hosted Muse Space this tool runs on, the inventory and roadmap
// checklist are stored server-side per user. This standalone package has no
// server, so the same records are kept in the browser's localStorage
// instead — same fields, same validation limits, same computed quantum-risk
// model, same sample inventory. Data never leaves the device; clearing the
// browser's site data clears the inventory (export CSV / CBOM / the
// markdown report first if you need a copy).
//
// The risk model below is the server model's twin: Shor's algorithm breaks
// all public-key schemes based on factoring or discrete logarithms;
// Grover's algorithm halves the effective strength of symmetric keys and
// hash preimage resistance; long-lived confidential data raises a
// Shor-vulnerable asset to critical because of harvest-now, decrypt-later
// collection.

export const ALGORITHMS = [
  "RSA",
  "DH",
  "ECDH",
  "DSA",
  "ECDSA",
  "EdDSA",
  "AES-128",
  "AES-192",
  "AES-256",
  "3DES",
  "SHA-1",
  "SHA-256",
  "SHA-384",
  "SHA-512",
  "ML-KEM",
  "ML-DSA",
  "SLH-DSA",
  "FN-DSA",
  "LMS",
  "XMSS",
  "Hybrid classical + PQC",
  "Other / unknown",
] as const;

export const PURPOSES = ["key_exchange", "signature", "symmetric_encryption", "hashing", "other"] as const;
export const SENSITIVITIES = ["public", "internal", "confidential", "secret"] as const;
export const STATUSES = ["not_started", "assessing", "planned", "in_progress", "migrated"] as const;

export type Algorithm = (typeof ALGORITHMS)[number];
export type Purpose = (typeof PURPOSES)[number];
export type Sensitivity = (typeof SENSITIVITIES)[number];
export type Status = (typeof STATUSES)[number];
export type Risk = "critical" | "high" | "moderate" | "low" | "unknown";

export interface AssetInput {
  name: string;
  system: string;
  algorithm: Algorithm;
  keySize: string | null;
  purpose: Purpose;
  sensitivity: Sensitivity;
  retentionYears: number | null;
  owner: string | null;
  targetAlgorithm: string | null;
  notes: string | null;
}

export interface StoredAsset extends AssetInput {
  id: number;
  status: Status;
  isDemo: boolean;
  createdAt: string;
}

export interface Asset extends StoredAsset {
  risk: Risk;
  riskNote: string;
  recommendation: string;
}

export interface ChecklistEntry {
  itemKey: string;
  done: boolean;
}

export interface PlannerState {
  assets: Asset[];
  checklist: ChecklistEntry[];
}

// --- Quantum risk model ---------------------------------------------------

const SHOR_BROKEN = new Set(["RSA", "DH", "ECDH", "DSA", "ECDSA", "EdDSA"]);
const QUANTUM_SAFE = new Set([
  "AES-256",
  "SHA-384",
  "SHA-512",
  "ML-KEM",
  "ML-DSA",
  "SLH-DSA",
  "FN-DSA",
  "LMS",
  "XMSS",
  "Hybrid classical + PQC",
]);

function assess(row: StoredAsset): { risk: Risk; riskNote: string; recommendation: string } {
  const alg = row.algorithm;
  if (QUANTUM_SAFE.has(alg)) {
    return {
      risk: "low",
      riskNote:
        alg.startsWith("AES") || alg.startsWith("SHA")
          ? "Symmetric/hash strength holds up under Grover's algorithm at this size."
          : "Quantum-resistant algorithm (NIST-standardized or stateful hash-based).",
      recommendation: "No migration needed. Keep under crypto-agility review.",
    };
  }
  if (SHOR_BROKEN.has(alg)) {
    const longLived = row.retentionYears != null && row.retentionYears >= 10;
    const sensitive = row.sensitivity === "confidential" || row.sensitivity === "secret";
    const critical = longLived && sensitive;
    const recommendation =
      row.purpose === "signature"
        ? "Migrate to ML-DSA (FIPS 204); SLH-DSA (FIPS 205) as the hash-based fallback."
        : row.purpose === "key_exchange"
          ? "Migrate to ML-KEM-768 (FIPS 203), hybrid with X25519 during transition; ML-KEM-1024 for CNSA 2.0."
          : alg === "RSA" || alg === "DH" || alg === "ECDH"
            ? "Replace with ML-KEM (FIPS 203) for key establishment."
            : "Replace with ML-DSA (FIPS 204) for signatures.";
    return {
      risk: critical ? "critical" : "high",
      riskNote: critical
        ? "Broken by Shor's algorithm, and this data must stay secret long enough that harvest-now, decrypt-later collection applies today."
        : "Broken by Shor's algorithm once a cryptographically relevant quantum computer exists.",
      recommendation,
    };
  }
  if (alg === "AES-128" || alg === "AES-192") {
    return {
      risk: "moderate",
      riskNote: "Grover's algorithm halves effective key strength (AES-128 drops to ~64-bit quantum security).",
      recommendation: "Move to AES-256, the CNSA 2.0 symmetric standard.",
    };
  }
  if (alg === "SHA-256") {
    return {
      risk: "moderate",
      riskNote: "Grover's algorithm cuts preimage resistance to ~128 bits and collision resistance further; adequate today, thin margin for long-lived signatures.",
      recommendation: "Prefer SHA-384 or SHA-512 (CNSA 2.0) for new long-lived uses.",
    };
  }
  if (alg === "SHA-1" || alg === "3DES") {
    return {
      risk: "high",
      riskNote: "Already broken or deprecated against classical attacks, before any quantum consideration.",
      recommendation: alg === "SHA-1" ? "Replace with SHA-384/512 now." : "Replace with AES-256 now.",
    };
  }
  return {
    risk: "unknown",
    riskNote: "Algorithm not classified — identify exactly what is running before rating its quantum risk.",
    recommendation: "Pin down the algorithm and key size, then re-assess.",
  };
}

const RISK_ORDER: Record<string, number> = { critical: 0, high: 1, moderate: 2, unknown: 3, low: 4 };

function toAsset(row: StoredAsset): Asset {
  return { ...row, ...assess(row) };
}

// --- Persistence ------------------------------------------------------------

const STORAGE_KEY = "quantum-cyber-security:v1";

interface Persisted {
  assets: StoredAsset[];
  checklist: Record<string, boolean>;
  nextId: number;
}

const EMPTY: Persisted = { assets: [], checklist: {}, nextId: 1 };

function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<Persisted>;
    return {
      assets: Array.isArray(parsed.assets) ? parsed.assets : [],
      checklist: parsed.checklist && typeof parsed.checklist === "object" ? parsed.checklist : {},
      nextId: typeof parsed.nextId === "number" && parsed.nextId > 0 ? parsed.nextId : 1,
    };
  } catch {
    return { ...EMPTY };
  }
}

function save(data: Persisted) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage full or blocked (private mode): the in-memory change still
    // applied for this session; nothing else sensible to do here.
  }
}

// --- Validation (mirrors the hosted version's input limits) -----------------

function cleanText(value: string | null | undefined, max: number, fallback: string | null): string | null {
  if (value == null) return fallback;
  const trimmed = value.trim();
  if (trimmed.length > max) throw new Error(`Text is too long (max ${max} characters).`);
  return trimmed === "" ? fallback : trimmed;
}

function validateInput(input: AssetInput): AssetInput {
  const name = cleanText(input.name, 200, null);
  if (!name) throw new Error("Give the asset a name first.");
  if (!(ALGORITHMS as readonly string[]).includes(input.algorithm)) {
    throw new Error("Pick an algorithm from the list.");
  }
  if (!(PURPOSES as readonly string[]).includes(input.purpose)) throw new Error("Pick a purpose from the list.");
  if (!(SENSITIVITIES as readonly string[]).includes(input.sensitivity)) {
    throw new Error("Pick a sensitivity from the list.");
  }
  const retention = input.retentionYears;
  if (retention != null && (!Number.isInteger(retention) || retention < 0 || retention > 200)) {
    throw new Error("Years data must stay secret must be a whole number between 0 and 200.");
  }
  return {
    name,
    system: cleanText(input.system, 200, "") ?? "",
    algorithm: input.algorithm,
    keySize: cleanText(input.keySize, 60, null),
    purpose: input.purpose,
    sensitivity: input.sensitivity,
    retentionYears: retention,
    owner: cleanText(input.owner, 120, null),
    targetAlgorithm: cleanText(input.targetAlgorithm, 120, null),
    notes: cleanText(input.notes, 1000, null),
  };
}

// --- Sample inventory (fictional; loaded only on explicit request) ----------

const DEMO_ASSETS: (AssetInput & { status: Status })[] = [
  { name: "Public Web TLS (shop.example.com)", system: "Edge / CDN, fictional Acme Retail", algorithm: "ECDH", keySize: "P-256 / X25519", purpose: "key_exchange", sensitivity: "confidential", retentionYears: 15, owner: "Platform Team", status: "assessing", targetAlgorithm: "Hybrid X25519 + ML-KEM-768", notes: "Sample data — fictional. Long-lived customer data = harvest-now risk." },
  { name: "Customer VPN Gateway", system: "Edge firewall cluster", algorithm: "RSA", keySize: "2048-bit", purpose: "key_exchange", sensitivity: "secret", retentionYears: 20, owner: "Network Team", status: "planned", targetAlgorithm: "ML-KEM-1024 (CNSA 2.0)", notes: "Sample data — fictional. CNSA exclusive-use deadline 2030 for networking." },
  { name: "Code Signing Key (Release Pipeline)", system: "CI signing server / HSM", algorithm: "ECDSA", keySize: "P-256", purpose: "signature", sensitivity: "secret", retentionYears: 25, owner: "Release Eng", status: "in_progress", targetAlgorithm: "ML-DSA-65 + LMS for firmware", notes: "Sample data — fictional. Signing migrates first in CNSA 2.0 (2025 → 2030)." },
  { name: "Database Encryption at Rest", system: "Prod Postgres cluster", algorithm: "AES-256", keySize: "256-bit", purpose: "symmetric_encryption", sensitivity: "confidential", retentionYears: 12, owner: "Data Team", status: "migrated", targetAlgorithm: null, notes: "Sample data — fictional. Already quantum-resilient at AES-256." },
  { name: "Legacy SFTP / SSH Access", system: "Bastion hosts", algorithm: "RSA", keySize: "2048-bit", purpose: "key_exchange", sensitivity: "internal", retentionYears: 5, owner: "IT Ops", status: "not_started", targetAlgorithm: "Hybrid ML-KEM SSH (OpenSSH 9.9+ style)", notes: "Sample data — fictional." },
  { name: "Document Archive Hashing", system: "Long-term archive", algorithm: "SHA-256", keySize: null, purpose: "hashing", sensitivity: "confidential", retentionYears: 30, owner: "Compliance", status: "assessing", targetAlgorithm: "SHA-384", notes: "Sample data — fictional. 30-year retention thins SHA-256 margin." },
  { name: "Internal PKI Root CA", system: "Offline root CA", algorithm: "RSA", keySize: "4096-bit", purpose: "signature", sensitivity: "secret", retentionYears: 20, owner: "Security", status: "planned", targetAlgorithm: "ML-DSA-87 (CNSA 2.0)", notes: "Sample data — fictional. Root CA lifetime makes this critical-path." },
  { name: "Payment Token Vault", system: "Tokenisation service", algorithm: "AES-128", keySize: "128-bit", purpose: "symmetric_encryption", sensitivity: "secret", retentionYears: 10, owner: "Payments", status: "in_progress", targetAlgorithm: "AES-256", notes: "Sample data — fictional. Grover halves AES-128 to ~64-bit." },
  { name: "Firmware Signing (IoT Fleet)", system: "OTA update signer", algorithm: "EdDSA", keySize: "Ed25519", purpose: "signature", sensitivity: "confidential", retentionYears: 15, owner: "Embedded", status: "not_started", targetAlgorithm: "LMS / XMSS (stateful hash-based)", notes: "Sample data — fictional. CNSA 2.0 allows LMS/XMSS for firmware signing now." },
  { name: "Already Migrated: Hybrid TLS Pilot", system: "Internal API gateway", algorithm: "Hybrid classical + PQC", keySize: "X25519 + ML-KEM-768", purpose: "key_exchange", sensitivity: "internal", retentionYears: 8, owner: "Platform Team", status: "migrated", targetAlgorithm: null, notes: "Sample data — fictional. Example of a finished pilot — Phase 3 in the roadmap." },
];

// --- Store ------------------------------------------------------------------

export const store = {
  getState(): PlannerState {
    const data = load();
    const assets = data.assets
      .map(toAsset)
      .sort((a, b) => (RISK_ORDER[a.risk] ?? 9) - (RISK_ORDER[b.risk] ?? 9) || a.name.localeCompare(b.name));
    const checklist = Object.entries(data.checklist).map(([itemKey, done]) => ({ itemKey, done }));
    return { assets, checklist };
  },

  addAsset(input: AssetInput): Asset {
    const clean = validateInput(input);
    const data = load();
    const row: StoredAsset = {
      ...clean,
      id: data.nextId,
      status: "not_started",
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    data.nextId += 1;
    data.assets.push(row);
    save(data);
    return toAsset(row);
  },

  updateAsset(id: number, patch: Partial<AssetInput> & { status?: Status }): Asset {
    const data = load();
    const idx = data.assets.findIndex((a) => a.id === id);
    const existing = data.assets[idx];
    if (idx < 0 || !existing) throw new Error("No asset with that id.");
    if (patch.status !== undefined && !(STATUSES as readonly string[]).includes(patch.status)) {
      throw new Error("Pick a migration status from the list.");
    }
    const merged: StoredAsset = { ...existing };
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) {
        (merged as unknown as Record<string, unknown>)[key] = value;
      }
    }
    const clean = validateInput(merged);
    const updated: StoredAsset = { ...merged, ...clean, id: existing.id, status: patch.status ?? existing.status, isDemo: existing.isDemo, createdAt: existing.createdAt };
    data.assets[idx] = updated;
    save(data);
    return toAsset(updated);
  },

  deleteAsset(id: number): void {
    const data = load();
    data.assets = data.assets.filter((a) => a.id !== id);
    save(data);
  },

  setChecklistItem(itemKey: string, done: boolean): void {
    if (!itemKey || itemKey.length > 80) throw new Error("Checklist item key is missing or too long.");
    const data = load();
    data.checklist[itemKey] = done;
    save(data);
  },

  // Idempotent: clears previous sample rows first, never touches real assets.
  loadDemoData(): number {
    const data = load();
    data.assets = data.assets.filter((a) => !a.isDemo);
    for (const demo of DEMO_ASSETS) {
      const { status, ...input } = demo;
      data.assets.push({
        ...input,
        id: data.nextId,
        status,
        isDemo: true,
        createdAt: new Date().toISOString(),
      });
      data.nextId += 1;
    }
    save(data);
    return DEMO_ASSETS.length;
  },

  clearDemoData(): void {
    const data = load();
    data.assets = data.assets.filter((a) => !a.isDemo);
    save(data);
  },
};
