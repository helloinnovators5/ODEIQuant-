# Solana Post-Quantum Cryptography (PQC) Research and ODEI Quant Integration Assessment

**Research cut-off:** 5 December 2026  
**Status:** Public-source research and architecture assessment; no Solana integration or production cryptographic change has been made to ODEI Quant.  
**Purpose:** Assess Solana's current cryptographic exposure, ecosystem work, announced migration path, technical trade-offs and implications for ODEI Quant.

---

## 1. Executive findings

Solana has moved beyond general PQC discussion into a publicly announced, phased migration programme. On 3 December 2026, the Solana Foundation stated the following targets:

- **31 March 2027:** target for post-quantum recovery-key asset protection on Solana mainnet.
- **End of 2027:** target for the Quantumglow post-quantum consensus upgrade on mainnet.
- A post-quantum prototype cluster has been running since October 2026.
- The asset-protection plan uses pre-registered recovery keys across multiple post-quantum signature families.
- Quantumglow proposes replacing elliptic-curve-based consensus signatures with a hash-based design.

These are announced targets, not completed mainnet migrations. As of this research cut-off, the Solana Foundation's announcement describes the recovery-key programme and Quantumglow as planned work. Do not state that Solana mainnet is already fully quantum-safe. [Solana Foundation, 3 Dec 2026](https://solana.com/news/solana-is-going-post-quantum).

**Strategic conclusion for ODEI Quant:** Solana should be treated as a PQC-transitioning external blockchain ecosystem with promising protocol research and application-level experiments—not as a currently verified quantum-safe dependency. ODEI Quant should prepare for Solana's announced recovery-key and consensus milestones, but must verify activation, wallet/provider support, protocol versions, transaction formats, custody workflows and independent security evidence before relying on them.

## 2. Scope and threat model

This review considers:
1. User wallet/account authorization and asset recovery.
2. Validator consensus signatures and certificates.
3. Validator-to-validator communication and key establishment.
4. Block/shred/gossip authentication.
5. Smart-contract and application-level PQ signature verification.
6. Confidential data and proof systems.
7. Wallets, custodians, exchanges, multisig providers and developer tooling.
8. ODEI Quant's potential Solana-facing integration surfaces.

A sufficiently capable cryptographically relevant quantum computer could use Shor's algorithm against elliptic-curve discrete-log systems. Solana's current asset authorization uses Ed25519; the Foundation also identifies BLS12-381 in its consensus cryptography. These are not post-quantum signature systems. The Foundation's 3 December article says Ed25519 is the primary asset authorization mechanism and describes BLS12-381 as part of validator consensus. [Solana Foundation](https://solana.com/news/solana-is-going-post-quantum).

This is a long-term cryptographic migration issue, not evidence of a presently practical quantum attack on Solana. The Foundation states that assets are safe against known attacks today. The appropriate response is planned migration, key recovery preparation, crypto-agility and evidence—not panic transfers or unverified wallet changes.

## 3. Solana's public PQC programme

### 3.1 Asset recovery keys and account continuity

The Foundation's announced design introduces a native on-chain recovery-key registry. A user would pre-register one or more post-quantum public-key commitments while the existing Ed25519 authorization is still trusted. If a signature family is later compromised, the network could stop accepting that scheme and transition to a still-secure registered recovery key.

The stated goals are important:
- Preserve the user's existing account/address and associated assets rather than requiring every user to move funds to a new address.
- Allow multiple post-quantum signature families to be registered so the network has alternatives if a particular family is weakened.
- Provide a coordinated migration path for dormant accounts and long-lived holdings.
- Give exchanges and custodians a path to register recovery keys for accounts they control.

The Foundation says the planned native programme is intended to be ready in Q1 2027. It identifies three candidate signature families in the registry design:
- **Falcon-512 / FN-DSA:** lattice-based; approximately 897-byte public key and 666-byte signature in the Foundation's table.
- **ML-DSA-44 (Dilithium2):** lattice-based; approximately 1,312-byte public key and 2,420-byte signature.
- **SLH-DSA-128s:** hash-based; approximately 32-byte public key and 7,856-byte signature.

These byte sizes are useful planning values, not a complete transaction-cost or end-to-end security assessment. Signature size, public-key storage, verification cost, transaction limits, wallet support and operational key lifecycle all matter. [Solana Foundation](https://solana.com/news/solana-is-going-post-quantum).

**Important standardisation distinction:** ML-DSA and SLH-DSA are final NIST standards (FIPS 204 and FIPS 205). Falcon was selected by NIST for standardisation as FN-DSA, but NIST's PQC standardisation page still described FIPS 206 as in development at the research cut-off. Do not describe Falcon/FN-DSA as a final published FIPS 206 standard unless that status changes and is verified. [NIST PQC standardisation](https://csrc.nist.gov/Projects/post-quantum-cryptography).

### 3.2 Ed25519-PoKoS: proving legacy seed ownership

Anza's experimental **Ed25519 Proof of Knowledge of Seed (PoKoS)** project explores a zero-knowledge proof that a user knows the seed used to derive an Ed25519 key, without revealing the seed or secret key. The intent is to help a user prove continuity from an existing Ed25519 identity to post-quantum recovery material while retaining the existing on-chain identity.

The published experimental repository describes a proof over the seed-derivation path, using a Plonky3 STARK construction over SHA-512. This is a migration/recovery mechanism, not a post-quantum replacement for every current Ed25519 transaction signature. It also does not magically recover an imported private key for which the wallet does not retain the relevant derivation seed. The Foundation explicitly says a separate migration path will be detailed for keys imported without a seed.

Security review must examine the exact seed derivation, wallet backup model, domain separation, proof soundness, verifier implementation, key registration and recovery process. Users must never be asked to disclose seed phrases to ODEI Quant or to a third-party migration service. [Anza experimental PoKOS repository](https://github.com/anza-xyz/cryptography/tree/master/experimental/ed25519-pokos); [Solana Foundation](https://solana.com/news/solana-is-going-post-quantum).

### 3.3 Quantumglow: post-quantum consensus

Anza's 30 July 2026 research article presents **Quantumglow**, a post-quantum adaptation of Alpenglow. It identifies two major engineering challenges:
- PQ signatures are much larger than conventional Ed25519/BLS signatures.
- BLS aggregation gives compact quorum certificates, and there is no drop-in post-quantum replacement with the same constant-size aggregation characteristics.

Quantumglow's design responds by changing the consensus communication architecture rather than simply swapping signature algorithms:
- Replace BLS votes with **Ax**, an XMSS-style hash-based signature scheme tailored to the protocol.
- Replace BLS signature aggregation with an approval-message mechanism and locally recorded certificate events.
- Reduce per-shred signatures by authenticating block data through a signed block commitment and authenticated channels.
- Cache validator one-time public keys in advance to reduce signature overhead in messages.

Anza argues that this can preserve Alpenglow's fast finality path under normal conditions while retaining safety/liveness properties. This is a research design claim; it must be validated through formal review, multi-client implementation, adversarial network testing, validator-scale simulation and production activation evidence. Ax is a protocol-specific construction described by Anza as XMSS-style; do not equate it with a direct implementation of a NIST-approved LMS/XMSS profile without examining the formal specification and parameterisation. [Anza, Quantumglow, 30 Jul 2026](https://www.anza.xyz/blog/quantumglow-will-solana%E2%80%99s-performance-survive-quantum-computing).

### 3.4 Test-cluster performance: what the numbers mean

The Solana Foundation's 3 December 2026 update reports a post-quantum prototype cluster running at approximately 18.5k transactions per second. A contemporaneous Solana Compass report describing Anza's 1 December test says it used ten machines (eight validators and two load generators), ran for six hours, processed more than 26 million Falcon-512-signed transactions and averaged about 18,400 TPS.

The secondary report also records Anza's stated limitations:
- The workload was plain transfers, not representative of all mainnet traffic.
- The test did not establish mainnet throughput or a performance guarantee.
- Falcon-512 signatures are 666 bytes versus 64 bytes for Ed25519, increasing bandwidth.
- Eight validators cannot demonstrate scaling to the full validator set.
- Hash-based vote signatures do not have BLS-style constant-size aggregation, so consensus communication can grow with validator count.
- The test used the smallest Falcon parameter set; larger parameter sets have different costs.

Treat 18.4k/18.5k TPS as a prototype result under a defined test setup, not as proof that PQC has zero performance cost or that mainnet will sustain that rate. [Solana Foundation](https://solana.com/news/solana-is-going-post-quantum); [Solana Compass report, 3 Dec 2026](https://solanacompass.com/news/anza-details-solanas-post-quantum-key-registry-and-a-falcon-512-prototype-that-averaged-18400-tps).

### 3.5 Network key establishment

The Solana Foundation's update says the prototype work includes post-quantum validator connection setup using ML-KEM key exchange and Falcon authentication. This is a separate security layer from transaction signatures and consensus votes.

ODEI Quant must distinguish:
- **Key establishment:** ML-KEM or a supported hybrid key-establishment profile.
- **Peer authentication:** the signature/certificate scheme used to authenticate the remote validator or service.
- **Transaction authorization:** the signature or account authorization mechanism controlling assets.
- **Consensus authentication:** votes, certificates, block commitments and validator messages.

A PQ key exchange alone does not make a connection fully PQ-authenticated if the peer's certificate/signature remains quantum-vulnerable.

## 4. Application-level PQC in the Solana ecosystem

Protocol-level migration and application-level PQC are different. A smart contract can verify a PQ signature or gate a vault withdrawal before the base network itself has migrated its account and consensus cryptography. Such a contract does not make all Solana accounts, validators, RPC endpoints or network communications PQ-safe.

Examples found in public ecosystem material:

| Project / effort | Publicly described capability | Evidence level and caveat |
|---|---|---|
| Blueshift Winternitz Vault | Hash-based Winternitz one-time-signature vault for protecting selected assets | Solana Foundation describes it as an existing ecosystem solution. It is an application-level vault, not a chain-wide account migration. One-time signatures require careful state/nonce management and safe key progression. |
| Blueshift Vector | Off-chain transaction signing with on-chain verification adapters for Ed25519, secp256k1, ML-DSA-44, Falcon-512, Winternitz and XMSS | Public repository describes multiple scheme-specific programs. Verify exact release, deployment IDs, audit status, dependencies and network before relying on it. |
| Falcon verifier implementations | Application-level Falcon verification in SVM programs | Demonstrates an app path, but software verification cost, implementation correctness and audit status must be measured. Do not assume a native Solana syscall exists. |
| ML-DSA integration in Vector | ML-DSA-44 authorization adapter | Public repository evidence is not equivalent to protocol-wide support or an audited production wallet. |
| On-chain SLH-DSA + STARK research | Research implementation of SLH-DSA signature and STARK verification on Solana L1 | Journal of Open Source Software paper (published 18 July 2026) reports a research-oriented reference implementation and devnet benchmarks. It explicitly does not implement persistent PQ account binding or a full account migration. |

Sources: [Solana Foundation quantum readiness](https://solana.com/news/quantum-readiness); [Blueshift Vector repository](https://github.com/blueshift-gg/vector); [Vector ML-DSA/XMSS change](https://github.com/blueshift-gg/vector/pull/13); [JOSS solana-pqzk-fullchain paper](https://joss.theoj.org/papers/10.21105/joss.09923).

**Operational warning:** a repository saying a program is deployable or showing a mainnet program address is not proof of an independent security audit, safe custody, correct key management or suitability for institutional funds. Require verified source-to-deployment correspondence, reproducible builds, audit reports, incident history, owner/key recovery procedures and independent review.

## 5. Transaction size and runtime implications

Solana's 3 December announcement says transaction v1 became live on 15 September 2026 and raised the maximum transaction size from 1,232 bytes to 4,096 bytes. This is important because PQ signatures are larger than Ed25519 signatures. The same announcement identifies a proposed Keccak-p[1600] syscall intended to reduce the cost of on-chain hash-based cryptography.

The public SIMD-0579 proposal inspected for this research is marked **Idea** in the SIMD repository, with a proposed feature-gated syscall. The Solana Foundation announcement targets Q1 2027 for it; that target must not be confused with an accepted/activated feature. The proposal describes metered 12- and 24-round Keccak-p operations and calls out the need for programs to implement correct domain separation and tagging. [SIMD-0579 proposal](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0579-keccak-p1600-syscall.md); [Solana Foundation roadmap](https://solana.com/news/solana-is-going-post-quantum).

The larger payload ceiling does not remove all costs. Evaluate:
- transaction and instruction byte limits;
- signature and public-key storage;
- compute-unit consumption and fees;
- validator bandwidth and propagation;
- account rent/storage and registry update costs;
- wallet signing UX and hardware-wallet support;
- replay protection and stateful one-time key usage;
- RPC, indexer, custody and exchange compatibility.

## 6. Standards alignment and algorithm selection

| Algorithm / construction | Purpose | Standards position at research cut-off | Solana role described publicly |
|---|---|---|---|
| ML-KEM | Key encapsulation / key establishment | NIST FIPS 203 final | Validator connection key establishment in prototype reporting; broader use depends on protocol and client implementation |
| ML-DSA | General-purpose PQ signatures | NIST FIPS 204 final | Candidate account recovery key; ecosystem app-level authorization |
| SLH-DSA | Stateless hash-based PQ signatures | NIST FIPS 205 final | Candidate recovery key; research on-chain verification |
| Falcon / FN-DSA | Compact lattice-based signatures | NIST selected Falcon for standardisation; FIPS 206 was still listed as in development by NIST | Candidate recovery key; Anza/Firedancer implementation and prototype transaction signatures |
| Ax | Hash-based consensus signature construction | Anza Quantumglow research construction; do not label it a NIST FIPS algorithm | Proposed Quantumglow validator voting/consensus |
| Winternitz / WOTS+ | Hash-based one-time signatures | Construction family; implementation/profile-specific security and state rules apply | Application-level vaults and smart-account patterns |
| Ed25519-PoKoS | Zero-knowledge proof of knowledge/derivation of legacy Ed25519 seed | Experimental Anza research; not a signature standard | Proposed continuity/recovery bridge for seed-derived legacy accounts |

The NIST baseline remains important for ODEI Quant even where Solana makes ecosystem-specific choices. NIST IR 8547 (October 2026) is the transition-planning reference; NIST's PQC standardisation page lists FIPS 203/204/205 as final and FIPS 206 as in development. [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final); [NIST PQC standardisation](https://csrc.nist.gov/Projects/post-quantum-cryptography).

Do not select an algorithm solely because it has the smallest signature. Assess standardisation status, security assumptions, side-channel resistance, constant-time implementation, key/signature sizes, parameter strength, library maturity, independent audits, interoperability, hardware support, recovery and long-term maintainability.

## 7. Risks and open technical questions

### 7.1 Wallet and account migration
- How will the registry represent multiple schemes, versions and key rotations?
- How are seed-derived keys handled versus imported keys, hardware-wallet keys, multisig accounts, program-derived authorities and custodial accounts?
- What happens if a seed phrase is lost, compromised or duplicated?
- What is the recovery path if a registered PQ scheme is later weakened?
- How will wallets expose registration status and prevent phishing or malicious recovery-key substitution?
- Can a user prove that a recovery key was registered before a legacy scheme becomes unsafe?

### 7.2 Stateful hash-based keys
XMSS/Winternitz-style schemes have stateful or one-time signing constraints. Reusing a one-time signing key or losing synchronized state can undermine security or availability. Wallets, multisig systems, backup processes and custodians need robust monotonic state management, recovery and concurrency controls.

### 7.3 Consensus scale and client diversity
Quantumglow changes protocol communication and certificate mechanics, not merely an isolated signature primitive. Require:
- formal safety/liveness analysis;
- adversarial and partition testing;
- validator-scale simulations and public testnet results;
- multi-client implementations and independent interoperability tests;
- bandwidth, memory, CPU, storage and latency benchmarks;
- validator upgrade coordination, rollback and emergency procedures.

### 7.4 Smart-contract compatibility
Programs that verify signatures themselves, bridges, multisig authorities, custodians, hardware wallets, token authorities and off-chain indexers may need separate migration. A base-layer recovery registry does not automatically update every custom signature-verification program or external trust system.

### 7.5 Confidentiality and zero-knowledge systems
PQC signature migration does not automatically make confidential balances, encrypted application payloads, proof systems or bridges quantum-safe. Any confidentiality mechanism using elliptic-curve or pairing-based cryptography requires a separate review. Public on-chain data cannot be made secret retroactively; the relevant question is whether off-chain ciphertext and key-wrapping systems are exposed to harvest-now-decrypt-later risk.

### 7.6 Governance and activation
The Solana Foundation's dates are targets. Confirm the final SIMD/specification, feature-gate state, release versions, activation epoch/slot, validator adoption, wallet support and recovery-key UX from primary sources before classifying a capability as live.

## 8. ODEI Quant: Solana-specific controls and integration requirements

ODEI Quant should create a dedicated Solana dependency profile under the wider PQC programme. This is an inventory and integration requirement, not a claim that ODEI Quant currently connects to Solana.

### 8.1 Solana dependency inventory

For every Solana-facing service, record:
- network/cluster (mainnet-beta, devnet, testnet or private cluster);
- RPC provider, endpoint ownership, region, TLS profile and failover;
- wallet adapter, wallet types, signing provider and key custody model;
- transaction construction/version, message format, size assumptions and signer types;
- programs/Program IDs, program upgrade authority and deployed binary hash;
- token and asset standards, multisig, bridge and custody dependencies;
- validator or staking dependency, if any;
- signature verification and key establishment schemes by connection/hop;
- SDK, web3 client, hardware-wallet and browser compatibility;
- audit, deployment provenance, operational owner and incident contact.

Never store private keys, seed phrases, recovery secrets or raw key material in MAC, MAD, the inventory database, logs, support tickets or Demo Data. Store opaque references to an approved server-side custody/KMS system only where such a system is deliberately in scope.

### 8.2 MAC requirements
Add Solana-specific records for:
- Solana roadmap milestone and source version;
- network and RPC supplier PQC status;
- wallet/custodian recovery-key support;
- scheme and parameter set supported by each wallet/program;
- recovery-key registration state, but only as public metadata or a verifiable public-chain reference;
- transaction-size and compute-budget profile;
- protocol feature activation evidence;
- program audit/deployment provenance;
- exception, owner, expiry and compensating controls.

MAC must not sign transactions, hold wallet seed phrases, custody customer funds or autonomously rotate customer keys. Any future transaction-signing/custody feature requires a separate threat model, key-custody architecture, regulatory review and explicit approval.

### 8.3 MAD measures
Report separate counts for:
- Solana integrations inventoried / unknown / owner-assigned;
- wallets and custodians with verified PQ recovery-key support;
- services using verified PQ/hybrid transport versus merely vendor-claimed support;
- programs with independently reviewed PQ verifier code;
- dependencies on Ed25519-only authorization or classical-only TLS;
- protocol roadmap milestones announced / specified / released / activated / independently verified;
- exceptions and overdue migration tasks.

Never collapse these states into a single “quantum safe” badge. Use explicit states: **unknown**, **announced**, **specified**, **available in test**, **released**, **activated**, **observed**, **independently verified**.

### 8.4 Runtime and security boundaries
- Keep Solana wallet signing on a user-controlled wallet or separately approved custody boundary; do not expose private key material to the ODEI browser or application server.
- Validate transaction intent, cluster, program IDs, account metas, fee payer, recent blockhash/nonce, amount, token mint and destination before presenting a signing request.
- Do not treat a PQ signature as proof that a transaction is economically safe or authorized under ODEI policy.
- Preserve ODEI ID, MFA, RBAC/ABAC, session-bound CSRF, transaction-bound authorization, immutable audit and fail-closed mutation controls.
- Maintain strict separation from ODELPay HUB. No shared wallet authority, payment signing keys, customer-fund access or cross-system key registry without separate approval.
- Do not route demo transactions to mainnet or connect Demo Data to real wallets, RPC write methods, customer assets or production signing keys.

## 9. Recommended ODEI Quant action plan

| Phase | Recommended action | Completion evidence |
|---|---|---|
| 0 — Now | Add Solana as a tracked ecosystem/dependency profile in the PQC programme; identify whether any ODEI module uses Solana | Approved scope record; integration status marked unknown until repository and environment discovery confirms it |
| 1 — Q4 2026 to Q1 2027 | Monitor recovery registry spec, SIMD status, transaction v1 compatibility, wallet/custodian roadmaps and feature gates | Source-linked standards watch; versioned compatibility matrix |
| 2 — Q1 to Q2 2027 | Build a non-production devnet integration test harness only after official programme interfaces and wallet support are available | Reproducible tests for account recovery metadata, wallet signing, transaction parsing, size/fees, RPC/TLS and failure handling |
| 3 — 2027 | Evaluate recovery-key registration and PQ transaction authorization using official supported wallets and programs; independently review key derivation and custody | Threat model, test evidence, wallet/vendor attestations, audit and explicit security acceptance |
| 4 — End 2027 onward | Evaluate Quantumglow only after specification, release, activation and multi-client validation | Validator/client release evidence, feature activation proof, interoperability and performance review |
| 5 — Continuous | Monitor NIST FIPS 206 status, Solana SIMDs, Anza/Firedancer releases, wallet support, audits and incident reports | Quarterly MAC/MAD status with sources, owners and review timestamps |

**Do not** deploy experimental Falcon/ML-DSA/SLH-DSA programs with real customer funds merely because they compile or pass local tests. Do not use an experimental one-time-signature vault as a general wallet replacement without a formal key-state and recovery design.

## 10. Acceptance criteria for any ODEI Solana PQC integration

A Solana PQC integration cannot be marked production-ready until all applicable criteria pass:

1. Official specification and protocol status confirmed; proposal/research status is not sufficient.
2. Exact cluster, release, feature activation and wallet/custodian compatibility independently verified.
3. Algorithms and parameter sets have a documented standards status and approved threat model.
4. Keys are generated, stored, backed up, rotated, revoked and recovered without exposing seed phrases or secrets.
5. Transaction intent and signer authorization are independently checked; PQ cryptography does not bypass business/risk controls.
6. Source-to-deployment provenance and program upgrade authority are verified.
7. Independent cryptographic and smart-contract security review is complete.
8. Negative tests cover malformed signatures, key substitution, replay, state rollback, one-time-key reuse, downgrade, wrong cluster, wrong program and compromised legacy-key scenarios.
9. Load and cost tests cover transaction size, compute units, fees, RPC limits, wallet UX and failure/recovery cases.
10. Immutable audit evidence records policy, approvals, transaction intent, public program/version metadata and verification outcomes without logging secrets.
11. ODELPay HUB and customer-fund boundaries remain intact.
12. MAC/MAD distinguish announced, specified, test, released, activated, observed and independently verified states.

## 11. Primary and supporting sources

### Primary Solana / Anza sources
1. Solana Foundation, [Solana Is Going Post-Quantum: Lands on Mainnet by March 2027](https://solana.com/news/solana-is-going-post-quantum), 3 December 2026.
2. Solana Foundation, [Solana's Quantum Readiness](https://solana.com/news/quantum-readiness), 27 April 2026.
3. Anza, [Quantumglow: Will Solana's Performance Survive Quantum Computing?](https://www.anza.xyz/blog/quantumglow-will-solana%E2%80%99s-performance-survive-quantum-computing), 30 July 2026.
4. Anza, [experimental Ed25519-PoKOS repository](https://github.com/anza-xyz/cryptography/tree/master/experimental/ed25519-pokos).
5. Solana Foundation SIMD repository, [SIMD-0579 — Keccak-p[1600] Syscall](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0579-keccak-p1600-syscall.md). The inspected proposal status was Idea.

### Standards
6. NIST, [PQC Standardisation Project](https://csrc.nist.gov/Projects/post-quantum-cryptography).
7. NIST, [FIPS 203 — ML-KEM](https://csrc.nist.gov/pubs/fips/203/final).
8. NIST, [FIPS 204 — ML-DSA](https://csrc.nist.gov/pubs/fips/204/final).
9. NIST, [FIPS 205 — SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final).
10. NIST, [IR 8547 — Transition to Post-Quantum Cryptography Standards](https://csrc.nist.gov/pubs/ir/8547/final), October 2026.

### Ecosystem and research
11. Blueshift, [Vector repository](https://github.com/blueshift-gg/vector).
12. Blueshift, [Vector ML-DSA-44 / Winternitz / XMSS change](https://github.com/blueshift-gg/vector/pull/13).
13. Yano, [solana-pqzk-fullchain, Journal of Open Source Software](https://joss.theoj.org/papers/10.21105/joss.09923), published 18 July 2026.
14. Solana Compass, [Anza's post-quantum key registry and Falcon-512 prototype report](https://solanacompass.com/news/anza-details-solanas-post-quantum-key-registry-and-a-falcon-512-prototype-that-averaged-18400-tps), 3 December 2026. Secondary reporting; use the Solana Foundation and Anza sources for roadmap claims.

## 12. Research limitations and status statement

This assessment is based on public material available by 5 December 2026. It is not a Solana protocol audit, wallet audit, validator review, legal opinion, penetration test, vendor attestation or production deployment assessment. It does not establish the live status of every validator, wallet, RPC provider, exchange, custodian, bridge, program or feature gate. Those must be verified against current primary sources and authorized test environments.

No Solana wallet, RPC endpoint, private key, seed phrase, program, transaction, validator, production environment or ODEI Quant runtime setting was accessed or changed for this research.

**Final status:** Solana has announced a credible, technically substantive PQC migration direction and reported encouraging prototype work. Mainnet asset-recovery and consensus milestones remain future targets at this research cut-off. ODEI Quant should track and test the ecosystem's transition without claiming current quantum-safe integration.
