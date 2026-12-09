# OQ-15 Pending Limit Simulator

The OQ-15 OMS exposes the deterministic pending-limit simulator alongside the order state machine. It supports subsequent-bar limit touch, volume-capped partial fills, expiry and cancellation in simulation mode only. It does not persist order/fill aggregates, reserve cash or inventory, or connect to a broker; those production controls remain required.
