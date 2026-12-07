# Security policy

ODEI Quant is a financial-administration platform. A defect that leaks a credential,
bypasses an authorization decision, or lets one tenant reach another tenant's data is
treated as a security incident, not a bug.

## Reporting a vulnerability

**Do not open a public issue, pull request or discussion for a suspected vulnerability.**

Report privately through GitHub: open the **Security** tab and choose **Report a
vulnerability** (private advisory) on `helloinnovators5/ODEIQuant-`. This is the only
supported channel. Do not fall back to a public issue, pull request, discussion or
commit comment because that channel was unavailable — wait and re-open the advisory form
instead.

Include, as far as you can:

- Affected component (`src/`, `server/`, `database/`, CI, or documentation).
- Affected commit, tag or branch.
- Reproduction steps or a proof-of-concept.
- The impact you believe it has (data disclosure, privilege escalation, denial of
  service, supply chain).
- Whether you intend to publish, and any deadline you are working to.

Please do **not** include real credentials, production tokens, customer data or
personal data in a report. Redact them; describe the shape of the secret instead.

## What to expect

This is a maintained repository, not a staffed security operations centre. The
response targets below are best-effort commitments, not contractual SLAs:

| Stage | Target |
|---|---|
| Acknowledgement of the report | 5 business days |
| Initial triage and severity assessment | 10 business days |
| Fix or documented mitigation for critical/high findings | 30 calendar days |
| Coordinated disclosure | Agreed with the reporter; 90 days by default |

We will tell you if a target will be missed rather than let the report go silent. We
will credit reporters in the advisory unless asked not to.

## Scope

In scope:

- `src/` — the browser client, including authentication, token handling and API calls.
- `server/` — the Node HTTP boundary, OIDC verification, RBAC, audit recording and the
  PostgreSQL adapters.
- `database/` — migrations, triggers and constraints that enforce control-plane
  invariants.
- `.github/workflows/` and `dependabot.yml` — supply-chain and CI configuration.
- Authentication/authorization logic that is reachable in any deployment of this code.

Out of scope by design, and therefore not vulnerabilities in themselves:

- The absence of an implemented feature. Routes published in
  `docs/admin-api.openapi.yaml` with `x-implementation-status: contract-only` are
  intentionally unimplemented and answer `501 NOT_IMPLEMENTED`. "This endpoint is not
  implemented" is a known state, not a finding. Report it only if it *succeeds*.
- Placeholder configuration (`https://api.example.invalid`, `.env.example` values).
- Missing hardening on a deployment we do not operate — for example, a self-hosted copy
  whose operator has relaxed TLS verification or exposed an administrative port.
- Findings that require an already-compromised administrator workstation or an
  attacker who already holds valid administrative bearer tokens.
- Report quality issues (typos, style) in documentation.

## Rules of engagement

- Do not test against infrastructure you do not own or have written permission to test.
  There is no production instance of this repository operated for public testing.
- Do not access, modify, retain or exfiltrate data that is not yours. Use your own test
  accounts and synthetic data.
- Do not run automated scanners that generate sustained load against shared CI.
- Do not attempt denial-of-service, physical access, social engineering, or testing of
  third-party identity providers.
- Do not open a pull request that contains a working exploit.

## Secrets and credentials

- No secret value belongs in the browser bundle, `VITE_*` variables, source code, tests,
  fixtures, CI logs or documentation. Every `VITE_*` value is public by definition.
- Configuration may hold only opaque references with a `secret://`, `kms://` or
  `vault://` scheme. The service rejects raw secret-looking values in change-request
  payloads; do not weaken that validation.
- If you believe a real credential has been committed, report it privately **and**
  rotate it. Removing the commit is not sufficient; assume it is disclosed.
- Report exposed secrets through the private advisory channel, never a public issue,
  even if the credential looks expired.

## Supported versions

Only the `main` branch is supported. There are no maintained release branches, and no
backports to historical tags. A fix for a reported vulnerability lands on `main`.

## Non-production status

This repository is a foundation, not a live financial service. It holds no customer
funds, executes no trades, connects to no broker and stores no real customer data.
That reduces blast radius; it does not reduce the seriousness of a vulnerability in
the authorization, audit or secret-handling code, which must be correct before any of
those capabilities are enabled.

See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for the verified
capability boundary and [docs/architecture.md](docs/architecture.md) for the security
model this policy protects.
