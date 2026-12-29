# ODEI Quant Post-Quantum Cryptography Programme
## Global research, risk assessment and implementation blueprint

**Document status:** Research and proposed programme baseline  
**Research cut-off:** 5 December 2026  
**Repository:** `helloinnovators5/ODEIQuant-`  
**Scope:** ODEI Quant platform, all OQ-01–OQ-24 modules, MAC/MAD, identity, APIs, data stores, CI/CD, cloud services and third-party dependencies  
**Important:** This document establishes a programme proposal and engineering requirements. It does not assert that ODEI Quant currently uses post-quantum cryptography or is quantum-safe.

---

## 1. Executive decision

ODEI Quant should establish a cross-platform **Post-Quantum Cryptography (PQC) and Cryptographic Agility Programme**. It should be governed as a long-lived security transformation, not as a standalone cryptography feature or a one-time algorithm upgrade.

The programme has five outcomes:

1. Discover and maintain a complete inventory of cryptographic use across the platform and its suppliers.
2. Prioritise quantum-vulnerable use by data sensitivity, confidentiality lifetime, exposure, business criticality and migration difficulty.
3. Make the platform cryptographically agile so algorithms, protocols, certificates, keys and providers can be changed through controlled configuration and tested releases.
4. Migrate supported use cases to standards-based post-quantum algorithms and protocols, using approved hybrid modes only where interoperability or transition policy requires them.
5. Prove the migration with evidence, independent review, operational monitoring and retirement of temporary classical-only exceptions.

**Recommendation:** adopt the NIST PQC standards as the default algorithm baseline, monitor NIST/IETF and relevant national guidance continuously, and use a risk-based schedule. Do not invent algorithms, implement cryptographic primitives in application code, or advertise the platform as quantum-safe based only on library support.

The programme is especially important for data that must remain confidential for many years. An adversary can collect encrypted traffic or stored ciphertext now and attempt decryption later (“harvest now, decrypt later”). Data lifetime, not only the expected arrival date of a cryptographically relevant quantum computer, therefore drives urgency.

## 2. What the quantum threat does — and does not — mean

A sufficiently capable cryptographically relevant quantum computer could use Shor's algorithm to break widely deployed public-key cryptography based on integer factorisation and discrete logarithms. This threatens RSA, finite-field Diffie–Hellman, elliptic-curve Diffie–Hellman, ECDSA and EdDSA for the relevant key-establishment and signature purposes.

The practical consequences include:
- Confidentiality risk for recorded TLS/VPN/API traffic and encrypted data where the data-encryption key is protected by vulnerable public-key key establishment or key wrapping.
- Authentication and integrity risk for identity tokens, certificates, code signatures, software updates, signed documents, device identities and long-lived trust anchors.
- Long-term evidence risk for financial, audit, compliance and approval records whose signatures may need to be validated years after creation.
- Supply-chain risk where a cloud provider, identity provider, CDN, payment/market-data partner, HSM, database, backup service or client cannot support a compatible migration.

This is not a reason to replace every cryptographic primitive indiscriminately. Grover's algorithm gives a quadratic speed-up against generic brute-force search, rather than the same catastrophic break as Shor's algorithm against RSA/ECC. NIST's 2026 transition report says existing symmetric cryptography and hash standards are significantly less vulnerable than the affected public-key standards. ODEI Quant should prefer strong symmetric configurations (including AES-256 and SHA-384/SHA-512 where appropriate to the protocol and provider) while preserving approved modes, key management and performance requirements.

A hybrid TLS key exchange does **not** automatically make certificate signatures, OIDC tokens, JWTs, software signatures or stored signed records post-quantum. Key establishment and digital signatures are separate migration workstreams and must be assessed separately.

## 3. International standards and policy investigation

### 3.1 NIST — primary algorithm and transition baseline

NIST published three final PQC Federal Information Processing Standards on 13 August 2024:

| Standard | Algorithm | Function | ODEI Quant relevance |
|---|---|---|---|
| FIPS 203 | ML-KEM | Key encapsulation / key establishment | TLS and other supported session-key establishment; public-key protection of data-encryption keys |
| FIPS 204 | ML-DSA | Digital signatures | Service identities, software and artifact signing, signed approvals and long-lived records when supported by the format and trust ecosystem |
| FIPS 205 | SLH-DSA | Stateless hash-based digital signatures | Alternative signature family for selected long-lived trust and assurance use cases; evaluate size/performance trade-offs |

NIST IR 8547 (final, October 2026) is the current transition-planning reference located in this research. It states that quantum-vulnerable public-key cryptography is to be deprecated after 2030 and disallowed under NIST standards and guidelines after 2035. It identifies earlier dates for US federal high-value/high-impact and sensitive systems: PQC key establishment by 31 December 2030 and digital signatures by 31 December 2031. These federal deadlines are not automatically legal obligations for ODEI Quant, but they are strong planning benchmarks.

NIST IR 8547 recommends ML-KEM-768 as the default parameter set, with ML-KEM-1024 where higher security is required or performance permits. It identifies HQC as selected for standardisation as an alternative KEM; selection is not the same as a final published standard. ODEI Quant must not deploy HQC as a production standard until the relevant final specification, implementation guidance and ecosystem support are confirmed.

NIST has published errata/potential-update notices for FIPS 203 and FIPS 204. The programme must track current errata and revisions before selecting a library version or claiming conformance.

### 3.2 United Kingdom — NCSC migration planning

The UK NCSC migration guidance uses a staged organisation-wide approach:
- By 2028: complete discovery and assessment, define migration goals and create an initial plan.
- By 2031: complete highest-priority migration activities and refine the full migration plan.
- By 2035: complete migration of systems, services and products.

The NCSC stresses data sensitivity, critical communications, legacy dependencies, supplier engagement and asset management. Its 2 December 2026 statement calls for urgent preparation and highlights the 1 January 2031 priority milestone. This is guidance for UK organisations, not a universal legal deadline for ODEI Quant.

### 3.3 United States — NSA CNSA 2.0

NSA's Commercial National Security Algorithm Suite 2.0 provides quantum-resistant algorithm direction for US national security systems and a phased transition running through 2031. Its published CSfC milestones include 2026 requirements updates, 2027 availability of components supporting CNSA 2.0, 2028 requirements for listed components, and 2030 mitigation across registered solutions.

CNSA 2.0 is a specialised national-security suite, not a blanket algorithm profile to copy into a commercial fintech product. ODEI Quant should use NIST FIPS and protocol standards as its general baseline, and apply CNSA-specific requirements only if a contract, customer, jurisdiction or system classification makes them applicable.

### 3.4 European Union — coordinated transition

The European Commission's Recommendation (EU) 2024/1101 and the June 2025 coordinated implementation roadmap call for national transition strategies, milestones, cross-border interoperability and coordinated adoption. The Commission describes hybrid schemes as one possible transition approach. This supports ODEI Quant's need for interoperable protocol profiles and supplier coordination if it serves EU-connected counterparties or customers.

### 3.5 Canada — explicit public-sector roadmap

The Canadian Centre for Cyber Security roadmap (ITSM.40.001, effective 23 June 2025) sets:
- April 2026: initial departmental PQC migration plan.
- From April 2026: annual progress reporting.
- End of 2031: high-priority systems migrated.
- End of 2035: remaining systems migrated.

It also makes clear that migration means mitigating quantum risk, not merely adding algorithm support. ODEI Quant should measure actual negotiated and verified protection, not the presence of a PQC library or feature flag.

### 3.6 Australia — accelerated transition benchmark

Australian Signals Directorate guidance reviewed in September 2025 recommends a refined transition plan by end-2026, commencing migration of critical systems and data by end-2028, and completing transition by end-2030. Its cryptography guidance calls for future equipment, applications and libraries to support post-quantum algorithms, SHA-384/SHA-512 and AES-256 by 2030. This is a useful accelerated benchmark, but it is not a binding ODEI Quant requirement unless applicable through a customer or jurisdiction.

### 3.7 Uganda — local regulatory and policy context

Uganda's Data Protection and Privacy Act, 2019 (Chapter 97, consolidated version accessed) requires appropriate, reasonable technical and organisational safeguards, risk identification, verification of safeguards and continual updates in response to new risks. It does not prescribe a PQC algorithm or a quantum-migration deadline in the provisions reviewed. The Act's security duties provide a risk-governance basis for planning emerging cryptographic threats; do not represent PQC as an express statutory requirement under that Act.

NITA-U announced the updated National Information Security Framework (NISF) 2026 on 15 July 2026. NITA-U describes it as strengthening governance, cybersecurity assessment, baseline security controls and resilience, including critical information infrastructure and operational technology. ODEI Quant should map the PQC programme to the official NISF 2026 documents and toolkit during a formal Uganda compliance review. This research found the launch announcement; it did not independently inspect the full NISF toolkit or establish a PQC-specific NISF control.

### 3.8 IETF / TLS protocol standardisation

RFC 10024 (August 2026) defines TLS 1.3 post-quantum/traditional hybrid key-agreement mechanisms:
- X25519MLKEM768
- SecP256r1MLKEM768
- SecP384r1MLKEM1024

It combines ML-KEM with ephemeral Diffie–Hellman. RFC 10024 is listed as a Proposed Standard. RFC 9954 describes a general hybrid key-exchange construction for TLS 1.3. ODEI Quant should use supported, standards-based protocol implementations and provider configurations, not hand-build key combiners or protocol extensions.

**Interoperability warning:** TLS 1.3 hybrid key exchange protects the key-establishment part of the connection. It does not, by itself, migrate X.509 certificate signatures, OIDC/JWT signatures, code signing, or document signatures. Those require independent support across the signer, verifier, certificate profile, identity provider and client ecosystem.

## 4. What this means for the current ODEI Quant architecture

The repository baseline reviewed for this research is Vite + React + TypeScript with a separate Node HTTP server, PostgreSQL adapters, OIDC Authorization Code + PKCE browser identity, a JOSE-based RS256 bearer-token verifier, and a server-side administration foundation. The repository README and implementation-status document explicitly state that the platform is not production-operational and that the identity provider/database are not configured.

The following observations are repository-level findings, not production traffic measurements:

| Surface | Evidence in current repository | PQC investigation / future control |
|---|---|---|
| Browser identity | `oidc-client-ts`, Authorization Code + PKCE, bearer access token provider | Identify OIDC issuer signing algorithms, JWKS/JWT verification, browser/runtime support and provider PQC roadmap. PKCE does not itself make token signatures quantum-resistant. |
| Server JWT verification | `jose` RS256 verifier | Inventory the actual JWT signing algorithm, issuer, key rotation and verifier ecosystem. Do not change to an unsupported JWT algorithm or custom token format. |
| TLS / ingress | Separate server and Vercel-oriented project architecture; no live deployment evidence inspected | Map browser-to-edge, edge-to-origin, service-to-service, admin, database and supplier TLS termination separately. Obtain provider-specific PQ key-exchange evidence. |
| PostgreSQL | SQL migrations and `pg` client dependency | Determine TLS mode, certificate verification, database endpoint/provider, encryption at rest, backups, WAL/replication and key-wrapping architecture. |
| Sessions / CSRF | Session foundation adapters and request-security work exist on the security branch but are not runtime-integrated | Add future PQC coverage to session establishment, signing, key rotation and recovery without bypassing existing session/CSRF gates. |
| Audit and approvals | PostgreSQL audit and transactional change-request foundations | Protect long-lived audit evidence with supported signature and timestamp renewal strategy; retain original evidence and algorithm metadata. |
| MAC / Vercel | Metadata/read-only configuration foundation; Vercel worker not implemented | Inventory secret manager, Vercel edge/runtime, deployment signing, build artifacts and vendor support before choosing a migration. |
| CI/CD and software supply chain | GitHub repository and CI workflows | Inventory Git commit/signature policy, release artifacts, container/image signatures, package provenance, runners, build attestations and dependency verification. |
| Quant modules | OQ-01–OQ-24 registered; no module currently verified built in the baseline status | Require every module to declare crypto dependencies and migration evidence before it can be marked PQC-assessed or PQC-ready. |
| ODELPay HUB boundary | Explicit separation requirement in architecture documentation | Treat payment/funds systems as an external boundary. No direct integration or shared key authority is permitted without separately approved architecture and risk review. |

No evidence in the files reviewed establishes that the deployed Vercel edge, identity provider, database service, browsers, HSM/KMS, or external market-data/broker counterparties support a given PQC algorithm. This is a vendor and environment discovery task, not something that can be inferred from application dependencies.

## 5. Programme workstreams

### PQC-01 — Governance, policy and standards watch
- Name an accountable executive sponsor, programme owner, cryptography/security architect, platform engineering owner, data owners, risk/compliance owner and supplier/procurement owner.
- Maintain an approved cryptographic policy, standards register, exception register and decision log.
- Track NIST FIPS/IR/errata, IETF RFC status, NCSC, NSA, EU, Canadian, Australian and relevant Ugandan guidance.
- Define policy by data classification, use case, approved algorithm, parameter set, protocol, library/provider, validation requirement and deprecation date.
- Review policy at least quarterly and on material standards/security advisories.

### PQC-02 — Cryptographic discovery and inventory
Create an authoritative cryptographic inventory, not just a source-code grep. Inventory direct and inherited use in code, runtimes, frameworks, certificates, cloud services, network edges, managed databases, endpoints, backups, vendors and hardware.

Each record should contain:
- Unique asset/use ID; system, module and environment; owner and supplier.
- Purpose: key establishment, encryption, signature, authentication, integrity, hashing, KDF, key wrapping or random generation.
- Protocol, algorithm, parameter set, certificate/key identifier and key size where safely observable.
- Library, version, runtime, operating system, hardware/HSM/KMS and provider.
- Data classification, confidentiality lifetime, integrity/trust lifetime and exposure path.
- Client/server counterparties, dependency chain, upgrade path, support date and migration blocker.
- Evidence source, discovery date, confidence, reviewer and next review date.

Never collect or store private keys, bearer tokens, passwords, secret values or raw key material in the inventory. Use opaque identifiers and secret references.

Inventory techniques:
1. Static source/dependency scans and configuration review.
2. Runtime TLS/certificate/handshake telemetry and endpoint scans in authorised environments.
3. Cloud, CDN, load balancer, database, KMS/HSM and identity-provider configuration exports.
4. SBOM/dependency and software-signing pipeline inspection.
5. Vendor questionnaires, contractual support statements and roadmap evidence.
6. Manual architecture review for cryptographic use hidden inside managed services or third-party APIs.

A source-code scan alone is not a complete inventory. A TLS scan alone is not a complete inventory.

### PQC-03 — Risk and migration prioritisation
Score each inventory item using a documented model:
- **Confidentiality lifetime:** how many years the data must remain secret.
- **Sensitivity and impact:** customer, financial, identity, trading, proprietary, regulated or critical-system impact.
- **Exposure:** public network, partner network, internal-only, offline or physically controlled.
- **Quantum-vulnerable primitive:** key establishment, signature, key wrapping or trust anchor.
- **Harvest-now-decrypt-later value:** whether ciphertext can be captured now and remains valuable later.
- **Migration complexity:** hardware, vendor, client compatibility, certificate format, data volume and operational downtime.
- **Dependency criticality:** whether a blocker affects many services or trust chains.

Use transparent risk bands and explainable scoring. High-risk data and high-value identity/signature systems must be prioritised even if they are not the easiest to migrate. Every unresolved dependency needs an owner, risk acceptance authority, compensating controls, target date and expiry/review date.

### PQC-04 — Cryptographic agility and platform architecture
- Centralise algorithm/provider policy and metadata in a server-side cryptographic policy registry, with versioning and approval.
- Keep cryptographic operations behind well-defined interfaces and maintained, vetted libraries or managed services.
- Separate algorithm choice from business logic and data formats where supported.
- Support versioned key identifiers, key rotation, certificate/trust-store rollover, algorithm negotiation and backward-compatible migration.
- Make policy fail closed for services whose required PQC mode is unavailable; never silently downgrade a protected path.
- Permit time-bounded legacy fallback only by approved exception with explicit monitoring and expiry.
- Keep secrets and private keys in KMS/HSM or approved secret manager; never put them in Vite/browser variables, Git, logs, audit payloads or the inventory.
- Test rollback and recovery, but do not permit rollback to a weaker mode on high-priority data without an approved exception.

### PQC-05 — Network and transport migration
- Map every TLS termination and re-encryption hop: browser → CDN/edge → Vercel/runtime → API → PostgreSQL, plus all partner and administrative connections.
- Establish TLS 1.3 support and assess standards-based hybrid ML-KEM key exchange where both peers and providers support it.
- Pilot RFC 10024 mechanisms only through maintained implementations with clear protocol negotiation and vendor support.
- Record the actual negotiated group and handshake outcome for test and production connections, with no secret logging.
- Test handshake size, latency, CPU/memory, connection reuse/resumption, proxies, WAF/CDN, load balancers, mobile/desktop clients and failover.
- Prevent silent classical-only fallback where a service's approved policy requires post-quantum protection.
- Do not claim end-to-end PQ protection if a downstream hop, VPN, partner link or managed service remains classical-only.

### PQC-06 — Identity, authentication, signatures and software trust
- Assess OIDC provider token signing algorithms, JWKS rotation, identity federation, device identities, admin sessions, MFA flows and recovery.
- Separate TLS key exchange from identity signatures: a hybrid TLS handshake does not make an RSA/ECDSA-signed OIDC token PQ-safe.
- Evaluate FIPS 204 ML-DSA and FIPS 205 SLH-DSA only where token, certificate, artifact and verifier formats are supported end to end.
- Inventory signing and verification separately; migrate verifiers before relying on new signatures.
- Assess X.509 certificate profiles, CA hierarchy, root/intermediate trust stores, OCSP/CRL, client certificates and certificate transparency dependencies.
- Assess signed source commits, release manifests, build attestations, container images, packages, firmware and deployment approvals.
- Define how long-lived signed audit and financial records will be validated, timestamped, re-signed or archived before legacy algorithms lose trust.
- Do not invent a custom JWT claim, certificate extension, signature envelope or proprietary identity scheme to simulate PQC.

### PQC-07 — Data-at-rest, backup and key-management migration
- Identify encryption-at-rest and envelope-encryption designs, KMS/HSM wrapping algorithms, key-encryption keys, data-encryption keys and recovery escrow.
- Determine whether public-key algorithms protect or transport the symmetric keys that protect stored data.
- Prioritise backups, archives, historical customer data, audit records and financial data with long retention periods.
- Test re-wrapping and rotation of existing keys, backup restoration, disaster recovery, key recovery and provider migration.
- Retain required access to legacy ciphertext under a controlled, monitored legacy policy until data is migrated or lawfully destroyed.
- Do not re-encrypt all data blindly; first understand the key hierarchy, retention obligations, recovery path and provider's supported migration mechanism.

### PQC-08 — Supplier, cloud and ecosystem readiness
- Obtain written PQC support statements and dated roadmaps from Vercel, identity provider, database/cloud provider, KMS/HSM vendor, CDN/WAF, observability, code-signing, backup, market-data, broker and other critical suppliers.
- Ask which exact algorithms, parameter sets, TLS versions, hybrid groups, certificate formats, runtimes and product versions are supported.
- Ask whether PQC is enabled by default, configurable, observable, FIPS-validated where required, and available in every relevant region/edge.
- Record end-of-support dates, migration fees, limitations, interoperability test evidence and contractual commitments.
- Treat unknown vendor support as an inventory gap and risk, not as proof of support or proof of incompatibility.

### PQC-09 — Test, assurance and operational evidence
- Unit and integration tests for algorithm/provider selection and invalid-key/signature rejection.
- Interoperability tests between real clients, edge services, origins and partners.
- Performance and capacity testing for larger keys, signatures, certificates, handshake messages and storage fields.
- Negative tests for downgrade, algorithm confusion, unsupported groups, invalid signatures, untrusted issuers and malformed cryptographic metadata.
- Key rotation, revocation, backup restore, disaster recovery and old-data migration tests.
- Independent cryptographic design review and implementation review; use validated modules where required by applicable policy.
- Runtime telemetry for negotiated protocol/group, signature algorithm, provider version, failures and legacy fallback, without logging secrets.
- Evidence must be reproducible, time-bound, attributable and attached to a specific system/version.

## 6. Proposed target algorithm and protocol policy

This is a proposed baseline to be validated against current NIST publications, errata, protocol support and provider certifications before implementation.

| Use | Proposed direction | Guardrails |
|---|---|---|
| New key establishment | FIPS 203 ML-KEM; use ML-KEM-768 as the initial general default | ML-KEM establishes shared secrets; it is not a bulk data-encryption cipher and does not authenticate a peer by itself |
| Higher-assurance key establishment | Consider ML-KEM-1024 | Only with documented threat model, interoperability and performance evidence |
| TLS transition | TLS 1.3 with a supported hybrid ML-KEM group during transition | RFC 10024 is Proposed Standard; provider/client support must be proven; no custom combiner |
| General PQ signatures | FIPS 204 ML-DSA, with parameter set selected by security policy | Verify end-to-end support in signer, certificate/token/document format and every verifier |
| Alternative PQ signatures | FIPS 205 SLH-DSA for selected use cases | Evaluate signature size, signing/verification performance and format support |
| Symmetric encryption | Approved authenticated encryption; prefer AES-256 where policy and interoperability support it | Keep keys protected, rotate correctly and use unique nonces as required by the selected mode |
| Hashing / KDF | Approved SHA-384/SHA-512 and approved KDFs appropriate to protocol | Do not substitute an ad hoc hash or KDF |
| Randomness | Approved cryptographic random bit generation from maintained platform/provider | No application-built PRNG or entropy shortcuts |
| Legacy RSA/ECC/DH | Inventory, risk-rank, isolate and migrate by approved schedule | Temporary coexistence must be explicit, monitored, approved and time-bounded |

The algorithm table is not a claim that every format (TLS, X.509, JOSE/JWT, SSH, code-signing, database, backup or HSM) already supports the same options. Support must be demonstrated at each layer.

## 7. ODEI Quant programme governance and MAC/MAD integration

The programme should be visible in MAC/MAD, while cryptographic secrets and privileged changes remain server-side.

### MAC capabilities proposed
- Cryptographic asset inventory management and import/export.
- Approved algorithm and protocol policy registry with versions and effective dates.
- Provider, library, runtime, certificate and key metadata; opaque KMS/HSM references only.
- Risk assessment and prioritised migration backlog.
- Vendor support register, dependency blockers and evidence.
- Change requests for policy updates, key rotation, TLS profile changes, signature migration and approved exceptions.
- Independent approval, separation of duties, immutable audit and rollback plans.
- Scheduled standards/errata review and exception expiry alerts.

### MAD metrics proposed
- Total cryptographic inventory records and percentage with a named owner.
- Percentage with verified algorithm, protocol, provider and version.
- Quantum-vulnerable records by risk band and use case.
- High-priority assets migrated / remaining / blocked.
- PQ-capable connections and actual negotiated PQ/hybrid connections, by hop.
- PQ signature coverage for signers and verifiers.
- Vendors assessed, vendors with committed roadmap, and unsupported dependencies.
- Exceptions by age, risk owner and expiry.
- Last discovery scan, last evidence refresh and standards-policy version.
- Test status, migration completion evidence and residual-risk trend.

All metrics must distinguish **discovered**, **vendor-claimed**, **configured**, **observed in runtime**, **tested**, and **independently verified**. Do not count a system as migrated merely because a library contains ML-KEM or a toggle is enabled.

### OQ-01–OQ-24 coverage
Every OQ module must declare its cryptographic dependencies and data/signature lifetime, even if it does not directly call a crypto library. Shared services (identity, API gateway, data layer, audit, CI/CD, cloud, secrets, backup and vendor integrations) must be represented as shared inventory assets and linked to all dependent modules. No OQ module should be marked PQC-assessed without evidence, and no module should be marked PQC-ready without applicable interoperability, security, performance and operational evidence.

## 7A. Initial code-derived cryptographic inventory (29 December 2026)

This is a **partial source-code inventory**, not the complete inventory acceptance gate. It was checked against repository main commit `f194bf1e93d2509a13303d9ffdb0a4a055212af1`. It records mechanisms directly visible in reviewed source and separates cryptographic primitives from deployment-level dependencies that remain unknown.

| Surface | Observed implementation | Quantum-transition relevance | Evidence / status |
|---|---|---|---|
| Administrative OIDC bearer verification | `jose` JWT verification is restricted to `RS256`; issuer and JWKS must share a trusted HTTPS origin. | RSA signatures are quantum-vulnerable under Shor's algorithm. This is a material identity-signature migration dependency; issuer/JWKS provider support and negotiated TLS remain unknown. | `server/adapters/oidc-authentication.mjs`; source-confirmed, provider configuration unverified. |
| Administrative browser sessions | Session and CSRF material must be canonical 32-byte base64url tokens; the browser cookie is HttpOnly, Secure and SameSite=Lax. | Opaque random session tokens are not public-key signatures. Assess entropy, lifecycle, server-side storage and TLS separately; cookie encoding is not itself a cryptographic algorithm. | `server/adapters/admin-session-bootstrap.mjs`, `server/adapters/admin-session-cookies.mjs`; validation confirmed, generator/storage implementation requires linked review. |
| Developer API credentials | 32-byte random secret material; SHA-256 digest stored for credential lookup; digest comparisons use constant-time equality. | SHA-256 and random-token construction are not threatened in the same way as RSA/ECC. Preserve strong entropy and protocol/domain separation; review hashing and storage independently. | `server/modules/developer-api-keys.mjs`; source-confirmed. |
| WooCommerce webhook authentication | HMAC-SHA-256 over exact raw request bytes, verified with constant-time comparison. | Symmetric MAC construction is not directly broken by Shor; assess secret entropy, rotation, provider support and the surrounding TLS channel. | `server/modules/woocommerce-webhook-verifier.mjs`; source-confirmed. |
| Telegram webhook authentication | Constant-time comparison of the configured shared-secret token. | Shared-secret authentication is not a public-key signature scheme. Assess secret generation, rotation, delivery channel and storage. | `server/modules/telegram-webhook-verifier.mjs`; source-confirmed. |
| Durable execution reservation intent | SHA-256 digest of normalized intent fields. | This is an integrity/idempotency fingerprint, not a public-key signature or key exchange. Preserve canonicalization and account-scoped identity. | `server/adapters/mongodb-account-reservations.mjs`; source-confirmed. |
| Vault secret resolution | Vault API calls require HTTPS, with HTTP permitted only for explicit loopback development endpoints. | Application code enforces transport URL policy, but actual TLS version, cipher suite, certificate chain, KMS/HSM backing, key wrapping and Vault deployment profile are not visible here. | `server/adapters/vault-secret-resolver.mjs`; source policy confirmed, deployed negotiation unknown. |
| Solana-facing cryptography | No Solana transaction-signing or PQC implementation was found in the repository path inventory at this checkpoint. | Treat Solana's published migration work as an external dependency; do not infer wallet, transaction-v2 or recovery-key support from research documents. | Repository path scan; no integration claimed. |

### Inventory gaps that remain open

- This is a targeted scan of identified identity, session, API-key, webhook, reservation and Vault files; it is **not exhaustive** across all source, dependencies, build artifacts, infrastructure, browser/edge TLS, PostgreSQL, MongoDB, backups, CI signing, package provenance, broker integrations or third-party providers.
- The exact OIDC issuer, key type/size, JWKS rotation policy, signing-key custody and post-quantum roadmap must be obtained from the configured identity provider. The application currently accepts only RS256 in this adapter; no hybrid/PQ JWT profile is implemented here.
- TLS termination and negotiated protocol/cipher suites for Vercel, database services, Vault, browsers and partner APIs must be measured from authorised deployed environments. Source URL validation alone is not evidence of negotiated cryptographic protection.
- Source confirms shared-secret HMAC and token hashing, but does not establish secret-manager key generation, rotation history, HSM protection or backup/recovery properties.
- No algorithm change is proposed by this inventory. It creates traceable discovery entries and explicit unknowns for the programme asset register.

## 8. Proposed programme schedule for ODEI Quant

These are internal target milestones proposed for planning, not legal deadlines.

| Period | Programme deliverables | Exit evidence |
|---|---|---|
| Q4 2026–Q1 2027 | Approve charter, owners, policy principles, data-lifetime model, supplier questionnaire and inventory schema | Approved programme charter, governance RACI, baseline policy and inventory model |
| Q1–Q2 2027 | Complete initial architecture and dependency discovery; assess identity, TLS, data encryption, audit/signing, CI/CD, backups and cloud providers | Owner-assigned inventory with confidence ratings and unknowns explicitly recorded |
| Q2–Q3 2027 | Risk-score assets; select pilot paths; secure vendor support commitments; design crypto-agility interfaces | Prioritised migration roadmap, approved target profiles, threat model and pilot acceptance criteria |
| Q3–Q4 2027 | Build isolated test harness and PQC interoperability/performance environment | Reproducible test results for selected clients, server, edge and provider versions |
| 2028 | Start critical-path pilots: transport/key establishment and long-lived sensitive data protection; begin signature/verifier readiness work | Pilot security review, rollback evidence, measured performance and supplier interoperability |
| 2029–2030 | Migrate highest-risk and long-confidentiality data paths; remove avoidable classical-only dependencies; strengthen signature and software-trust paths | Verified production evidence for priority systems; no unapproved fallback |
| By 2031 | Complete ODEI Quant high-priority migration target, including critical identity, data and communications paths | Independent high-priority assurance report and approved residual-risk register |
| 2032–2035 | Complete long-tail, legacy, archive, vendor and hardware migrations; retire exceptions | Full inventory coverage, approved decommissioning/exception evidence and final migration assurance |
| Continuous | Standards/errata watch, vulnerability response, provider changes, annual risk reassessment and crypto-agility drills | Quarterly MAD reporting and annual independent review |

The internal schedule deliberately uses the more conservative 2035 global completion horizon while aiming for early completion of priority paths. The programme should accelerate if threat intelligence, NIST guidance, supplier roadmaps, or customer/regulatory obligations require it.

## 9. Security, financial and operational guardrails

1. PQC must not bypass ODEI ID, MFA, RBAC/ABAC, approval separation, immutable audit, CSRF, session security or fail-closed mutation controls.
2. No cryptographic policy change, key rotation, certificate issuance, provider switch or legacy fallback is an unreviewed direct write from the browser.
3. MAC manages metadata and approved operations; private keys and secret values remain in server-side KMS/HSM/secret managers.
4. PQC must not create a direct integration into ODELPay HUB or share payment/customer-fund key authority. Any boundary change requires separate architecture, security, legal and risk approval.
5. Demo Data remains synthetic, isolated, OFF by default and incapable of reaching production customer data, payment rails, brokers or live trading.
6. No production cryptographic changes until isolated test, interoperability, performance, recovery, security review and explicit release acceptance pass.
7. Do not build custom cryptographic algorithms, home-grown key exchange, custom hybrid combiners, or proprietary certificate/token extensions.
8. Keep classical fallback disabled where PQ protection is required; any temporary exception must have a business justification, owner, compensating controls, expiry and audit trail.
9. Preserve historic verification and recovery requirements; migration must not destroy access to legally retained records or backups.
10. Do not claim FIPS validation, certification, compliance or quantum safety without the precise applicable validation and independent evidence.

## 10. Acceptance gates and measurable definition of done

The programme is not complete until all applicable gates pass:

- **Inventory gate:** all production and pre-production assets, protocols, providers and inherited dependencies are inventoried or explicitly marked unknown with an owner and deadline.
- **Risk gate:** every inventory record has data lifetime, sensitivity, exposure, business impact, quantum-vulnerability classification, priority and accountable owner.
- **Architecture gate:** approved crypto-agility design, algorithm policy, key lifecycle, trust-store/certificate strategy, migration and rollback design are reviewed.
- **Vendor gate:** critical suppliers provide exact support statements or are tracked as blockers with mitigation/replacement decisions.
- **Interoperability gate:** real clients, proxies, edge, API, database and relevant partners pass selected protocol and signature tests.
- **Performance gate:** load, latency, memory, message-size, storage, recovery and capacity thresholds are met.
- **Security gate:** independent review, downgrade resistance, negative tests, key lifecycle and recovery tests pass.
- **Operations gate:** runtime telemetry, alerting, incident playbooks, owner escalation, change approvals and rollback controls are operational.
- **Evidence gate:** each migrated asset has reproducible evidence and an independent reviewer; configured support is not counted as observed use.
- **Retirement gate:** deprecated classical-only use is disabled, isolated or explicitly excepted with an owner and expiry; all expired exceptions are blocked/escalated.

Recommended top-level programme KPI: **percentage of risk-weighted cryptographic assets with independently verified migration evidence**, accompanied by inventory coverage and residual exposure. A single percentage without these supporting measures can conceal unknown or unsupported dependencies.

## 11. First implementation increments

Do not begin by changing OIDC signing algorithms, TLS settings, JWT formats or database encryption in production. Build the governance and evidence foundation first.

1. Add a PQC programme section to MAC/MAD and a canonical policy/asset inventory data model.
2. Add PostgreSQL migrations for cryptographic assets, dependencies, risk assessments, approved algorithm profiles, migration tasks, supplier attestations, evidence, exceptions and immutable audit references.
3. Implement read-only inventory and dashboard endpoints first; fail closed if the database, audit writer or authorizer is unavailable.
4. Add controlled import/scanning pipelines that store metadata only and redact secrets.
5. Add risk scoring and dependency graph views; include all 24 modules and shared platform services.
6. Add vendor readiness and support-evidence workflow.
7. Create a non-production interoperability lab for TLS 1.3 hybrid ML-KEM and supported PQ signature verification.
8. Only after evidence and independent review, implement approved runtime/provider migrations one path at a time.

Keep the programme isolated from the existing change-request HTTP mutation work until that security lifecycle is fully integrated. Do not expand the current fail-closed mutation surface as a shortcut.

## 12. Open questions to resolve during discovery (not assumptions)

- Which exact Vercel products/regions/edge runtimes and TLS termination layers serve each ODEI Quant environment?
- Which OIDC identity provider is selected, and what are its PQC signing, JWKS, certificate and migration roadmaps?
- Which PostgreSQL hosting provider, TLS profile, encryption-at-rest/KMS, backup and replication configuration will be used?
- Which KMS/HSM/secret manager holds signing keys and data-encryption key wrappers?
- Which browsers, mobile/desktop clients, partner APIs, broker/market-data vendors and customer integrations must interoperate?
- Which OQ modules handle long-retention financial, customer, identity, audit or strategy data?
- What data-retention and evidence-validation periods apply by jurisdiction and customer contract?
- Which customers, institutional partners, insurers or regulators impose specific cryptographic profiles or deadlines?

These are discovery tasks. No vendor support or production setting is assumed in this document.

## 13. Research sources

Primary standards and government guidance reviewed on 5 December 2026:

1. NIST, [NIST IR 8547 — Transition to Post-Quantum Cryptography Standards (October 2026)](https://csrc.nist.gov/pubs/ir/8547/final) and [full report PDF](https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf).
2. NIST, [FIPS 203 — ML-KEM](https://csrc.nist.gov/pubs/fips/203/final).
3. NIST, [FIPS 204 — ML-DSA](https://csrc.nist.gov/pubs/fips/204/final).
4. NIST, [FIPS 205 — SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final).
5. NIST, [Migration to Post-Quantum Cryptography — NCCoE](https://www.nccoe.nist.gov/applied-cryptography/migration-to-pqc).
6. NIST, [Crypto Agility](https://csrc.nist.gov/Projects/crypto-agility).
7. NSA, [Commercial National Security Algorithm Suite 2.0](https://www.nsa.gov/Resources/CNSA-Suite/).
8. UK NCSC, [Timelines for migration to post-quantum cryptography](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines) and [2 December 2026 migration statement](https://www.ncsc.gov.uk/news/ncsc-advises-urgent-action-on-migration-to-post-quantum-cryptography).
9. European Commission, [Recommendation on a Coordinated Implementation Roadmap](https://digital-strategy.ec.europa.eu/en/library/recommendation-coordinated-implementation-roadmap-transition-post-quantum-cryptography) and [June 2025 roadmap](https://digital-strategy.ec.europa.eu/en/library/coordinated-implementation-roadmap-transition-post-quantum-cryptography).
10. Canadian Centre for Cyber Security, [ITSM.40.001 — Roadmap for migration to PQC](https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001).
11. Australian Signals Directorate, [Planning for post-quantum cryptography](https://www.cyber.gov.au/publication/planning-for-post-quantum-cryptography) and [Guidelines for cryptography](https://www.cyber.gov.au/ism/2026-12/guidelines-for-cryptography).
12. IETF RFC Editor, [RFC 10024 — PQ/T hybrid key agreement for TLS 1.3](https://www.rfc-editor.org/info/rfc10024/) and [RFC 9954 — Hybrid Key Exchange in TLS 1.3](https://www.rfc-editor.org/rfc/rfc9954.html).
13. Uganda Legal Information Institute, [Data Protection and Privacy Act, 2019 (Chapter 97)](https://ulii.org/en/akn/ug/act/2019/9/eng%402023-12-31).
14. NITA-U, [Launch of the Updated National Information Security Framework (NISF) 2026](https://www.nita.go.ug/news-updates/hon-lumumba-launches-updated-national-information-security-framework-nisf-2026).

### Research limitations

This is a standards and policy investigation, not a penetration test, cryptographic audit, legal opinion, vendor attestation or production deployment assessment. The research reviewed repository source files and public primary-source material. It did not inspect production traffic, cloud account settings, secret-manager contents, private keys, deployed certificates, vendor contracts, the complete NISF 2026 toolkit, or every third-party dependency. Those must be inspected through authorised access during the inventory phase.


## 14. Solana ecosystem assessment

The dedicated [Solana Post-Quantum Assessment](SOLANA_POST_QUANTUM_ASSESSMENT.md) extends this programme with a source-linked review of Solana's 2026 asset-recovery and Quantumglow announcements, Ed25519-PoKoS, candidate signature families, application-level vault/verifier projects, transaction/runtime constraints, protocol milestones and ODEI-specific integration controls.

Solana must be tracked as an external ecosystem dependency. Announced roadmap dates, experimental code, test-cluster results, application-level PQ verifiers and protocol activation are distinct evidence states. ODEI Quant must not claim a Solana integration or quantum-safe status until the exact wallet, RPC, program, network feature activation, cryptographic profile and end-to-end operating path have been independently verified.
