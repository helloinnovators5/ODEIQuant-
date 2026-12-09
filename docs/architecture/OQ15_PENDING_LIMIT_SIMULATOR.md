# OQ-15 Pending Limit Order Management

The OQ-15 OMS uses the native pending-limit aggregate alongside the order state machine. It supports buy-cash reservation, subsequent-bar limit touch, volume-derived or explicit partial-fill capacity, expiry and cancellation in simulation mode only. It remains in-memory; account-wide reservations, durable transaction-backed order/fill persistence and per-fill OQ-18 authorization are production integration requirements.
