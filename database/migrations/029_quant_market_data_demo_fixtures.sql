BEGIN;

-- A dedicated synthetic-only OHLCV table. These rows never enter production
-- market-data collections or customer trading accounts.
CREATE TABLE IF NOT EXISTS demo_data.market_data_fixtures (
  dataset_id uuid NOT NULL REFERENCES demo_data.datasets(id),
  provider_id text NOT NULL CHECK (provider_id = 'ODEI-SYNTHETIC'),
  instrument_id text NOT NULL CHECK (instrument_id = 'BTC-USD'),
  interval text NOT NULL CHECK (interval = '1d'),
  timestamp timestamptz NOT NULL,
  received_at timestamptz NOT NULL,
  open numeric(30, 8) NOT NULL CHECK (open > 0),
  high numeric(30, 8) NOT NULL CHECK (high > 0),
  low numeric(30, 8) NOT NULL CHECK (low > 0),
  close numeric(30, 8) NOT NULL CHECK (close > 0),
  volume numeric(30, 8) NOT NULL CHECK (volume >= 0),
  synthetic boolean NOT NULL DEFAULT TRUE CHECK (synthetic IS TRUE),
  PRIMARY KEY (dataset_id, instrument_id, interval, timestamp),
  CHECK (received_at >= timestamp),
  CHECK (high >= GREATEST(open, close)),
  CHECK (low <= LEAST(open, close))
);

CREATE INDEX IF NOT EXISTS demo_data_market_fixtures_series_idx
  ON demo_data.market_data_fixtures (dataset_id, instrument_id, interval, timestamp);

INSERT INTO demo_data.datasets (id, scope_id, synthetic, state, provider_key)
VALUES (
  '00000000-0000-4000-8000-000000000081',
  'workspace:quant-research',
  TRUE,
  'disabled',
  'quant-market-data'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('029_quant_market_data_demo_fixtures')
ON CONFLICT (version) DO NOTHING;

COMMIT;
