# OQ-17 portfolio arithmetic guards

OQ-17 portfolio valuation, exposure and attribution now use checked integer
arithmetic for financial quantities represented in minor units.

The engine rejects unsafe multiplication and addition rather than allowing
JavaScript's IEEE-754 number precision limit to silently corrupt portfolio
market value, cost basis, long/short exposure, gross exposure, equity, or
performance contribution totals. Price differences are also checked before
they are multiplied by position quantities.

This is a numeric safety boundary, not a complete portfolio service. Persistent
portfolio snapshots, multi-currency FX conversion, fractional-lot decimal
arithmetic, corporate actions, broker reconciliation and signed valuation
provenance remain separate implementation work. Do not treat a passing
calculation as evidence that a portfolio is reconciled with an external custodian.
