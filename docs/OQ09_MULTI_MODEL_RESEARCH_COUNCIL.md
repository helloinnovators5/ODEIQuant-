# OQ-09 Multi-model research council

## Model/provider catalogue

- OpenAI: GPT-6.2 Sol (default analyst role); GPT-6.2 Astra is a configurable higher-reasoning option.
- Anthropic: Claude Opus 5.5 (default bull-case role); Claude Fable 5.2 is an alternative long-horizon reasoning option.
- Google: Gemini 4 Carbon (default adversarial bear-case role).
- xAI: Grok 4.7 API model (default quant-skeptic role). Grok Bot is a separate always-on agent product, not an API model identifier; it is not treated as an execution provider.

These are provider model IDs, not a claim that one model is universally best. Re-evaluate latency, cost, citation quality, calibration, structured-output reliability, failure rates and task-specific performance on a frozen ODEI Quant benchmark before changing assignments.

## Council behaviour

The council uses four independent roles: market analyst, bull-case reviewer, bear-case reviewer and quantitative skeptic. Each opinion must include a bounded thesis, confidence, at least one citation from the immutable supplied source-ID set, invalidation conditions and risk flags. A provider failure, invalid output or unsupported citation fails the council closed.

Three matching directional stances are required to label a research consensus. Otherwise the result is contested. Even a consensus remains advisory, requires human review and independent OQ-18 risk authorization, and never authorizes paper or live execution on its own.

## Integration boundary

The repository currently contains an injected provider-neutral adapter contract and deterministic tests only. No provider API keys, HTTP clients, model calls, background scheduler or autonomous order tool are configured. Add official provider adapters behind secret-manager-backed credentials, tenant budgets, rate limits, timeout/retry controls, prompt-injection isolation, structured-output validation, source provenance and audit logging before enabling calls.

## Official model references

- OpenAI GPT-6.2 Sol and Astra: https://developers.openai.com/api/docs/models
- Anthropic Claude models: https://platform.claude.com/docs/en/models/overview
- Google Gemini 4 Carbon: https://deepmind.google/models/model-cards/gemini-4-carbon/
- xAI Grok 4.7: https://docs.x.ai/developers/models/grok-4.7