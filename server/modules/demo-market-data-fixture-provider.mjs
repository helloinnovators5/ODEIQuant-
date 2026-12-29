const DATASET_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROVIDER_KEY = "quant-market-data";
const EXPECTED_BAR_COUNT = 2_193;

const INSERT_FIXTURES = `
  WITH calendar AS (
    SELECT day::date AS bar_date,
           row_number() OVER (ORDER BY day)::integer AS sequence
      FROM generate_series(
        DATE '2020-01-01',
        DATE '2026-01-01',
        INTERVAL '1 day'
      ) AS days(day)
  ),
  price_path AS (
    SELECT bar_date,
           sequence,
           round((
             10000
             + sequence * 1.35
             + sin(sequence / 19.0) * 550
             + cos(sequence / 71.0) * 850
           )::numeric, 4) AS close_price
      FROM calendar
  ),
  ohlc AS (
    SELECT bar_date,
           sequence,
           close_price,
           COALESCE(lag(close_price) OVER (ORDER BY bar_date), close_price) AS open_price
      FROM price_path
  )
  INSERT INTO demo_data.market_data_fixtures (
    dataset_id, provider_id, instrument_id, interval, timestamp, received_at,
    open, high, low, close, volume, synthetic
  )
  SELECT $1,
         'ODEI-SYNTHETIC',
         'BTC-USD',
         '1d',
         bar_date::timestamp AT TIME ZONE 'UTC',
         (bar_date + 1)::timestamp AT TIME ZONE 'UTC',
         open_price,
         round((GREATEST(open_price, close_price) * 1.01)::numeric, 4),
         round((LEAST(open_price, close_price) * 0.99)::numeric, 4),
         close_price,
         (100 + mod(sequence * 17, 1000))::numeric,
         TRUE
    FROM ohlc
   ORDER BY bar_date
  ON CONFLICT (dataset_id, instrument_id, interval, timestamp) DO NOTHING
`;

function readContext(client, context, expectedAction) {
  if (!client || typeof client.query !== "function") {
    throw new TypeError("A PostgreSQL transaction client is required.");
  }
  if (
    !context ||
    typeof context !== "object" ||
    Array.isArray(context) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(context))
  ) {
    throw new TypeError("A plain synthetic fixture context is required.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(context);
  const allowed = new Set(["datasetId", "scopeId", "providerKey", "actorId", "action", "changeReason"]);
  const record = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowed.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Synthetic fixture context contains unsupported properties.");
    }
    record[key] = descriptor.value;
  }
  if (
    typeof record.datasetId !== "string" ||
    !DATASET_UUID.test(record.datasetId) ||
    record.providerKey !== PROVIDER_KEY ||
    record.scopeId !== "workspace:quant-research" ||
    record.action !== expectedAction
  ) {
    throw new TypeError("Synthetic fixture dataset scope, provider or action is invalid.");
  }
  return record.datasetId.toLowerCase();
}

async function insertFixtureBars(client, datasetId) {
  await client.query(INSERT_FIXTURES, [datasetId]);
  const result = await client.query(
    "SELECT count(*)::integer AS count FROM demo_data.market_data_fixtures WHERE dataset_id = $1",
    [datasetId],
  );
  if (result.rows[0]?.count !== EXPECTED_BAR_COUNT) {
    throw new Error("Synthetic market-data fixture row count does not match the deterministic dataset.");
  }
}

/**
 * Deterministic six-year daily OHLCV fixture provider. All writes are confined
 * to demo_data.market_data_fixtures and use the registry's open transaction.
 */
export function createQuantMarketDataFixtureProvider() {
  return Object.freeze({
    async seed(client, context) {
      const datasetId = readContext(client, context, "seed");
      const existing = await client.query(
        "SELECT count(*)::integer AS count FROM demo_data.market_data_fixtures WHERE dataset_id = $1",
        [datasetId],
      );
      if (existing.rows[0]?.count !== 0) {
        throw new Error("Synthetic market-data fixtures already exist; use reset to replace them.");
      }
      await insertFixtureBars(client, datasetId);
    },
    async reset(client, context) {
      const datasetId = readContext(client, context, "reset");
      await client.query("DELETE FROM demo_data.market_data_fixtures WHERE dataset_id = $1", [datasetId]);
      await insertFixtureBars(client, datasetId);
    },
    async remove(client, context) {
      const datasetId = readContext(client, context, "remove");
      await client.query("DELETE FROM demo_data.market_data_fixtures WHERE dataset_id = $1", [datasetId]);
    },
  });
}
