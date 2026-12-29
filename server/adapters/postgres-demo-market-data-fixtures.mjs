import { assessOhlcvSeriesIntegrity } from "../modules/market-data.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDENTIFIER = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;
const MAX_ROWS = 50_000;

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const record = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
    record[key] = descriptor.value;
  }
  return record;
}

function iso(value, label) {
  if (!(typeof value === "string" || value instanceof Date)) {
    throw new TypeError(`${label} must be an ISO timestamp or Date.`);
  }
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${label} is invalid.`);
  return date.toISOString();
}

/** Read-only, tenant-scope-checked access to MAC-owned synthetic market bars. */
export function createPostgresDemoMarketDataFixtureStore(pool) {
  if (!pool || typeof pool.query !== "function") {
    throw new TypeError("A PostgreSQL pool with query() is required.");
  }

  return Object.freeze({
    async getSeries(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Synthetic market-data fixture query",
        new Set(["datasetId", "scopeId", "instrumentId", "interval", "from", "to", "limit"]),
      );
      const { datasetId, scopeId, instrumentId, interval, from, to, limit = 10_000 } = options;
      if (typeof datasetId !== "string" || !UUID.test(datasetId)) {
        throw new TypeError("datasetId must be a UUID.");
      }
      if (
        typeof scopeId !== "string" ||
        scopeId.length < 1 ||
        scopeId.length > 200 ||
        scopeId.trim() !== scopeId
      ) {
        throw new TypeError("scopeId is invalid.");
      }
      if (typeof instrumentId !== "string" || !IDENTIFIER.test(instrumentId)) {
        throw new TypeError("instrumentId is invalid.");
      }
      if (interval !== "1d") throw new TypeError("Only the synthetic daily interval is available.");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_ROWS) {
        throw new RangeError(`limit must be between 1 and ${MAX_ROWS}.`);
      }
      const parameters = [datasetId.toLowerCase(), scopeId, instrumentId, interval];
      let range = "";
      if (from !== undefined) {
        const fromIso = iso(from, "from");
        parameters.push(fromIso);
        range += ` AND bars.timestamp >= $${parameters.length}`;
      }
      if (to !== undefined) {
        const toIso = iso(to, "to");
        parameters.push(toIso);
        range += ` AND bars.timestamp <= $${parameters.length}`;
      }
      if (from !== undefined && to !== undefined && new Date(from).getTime() > new Date(to).getTime()) {
        throw new RangeError("from must not be later than to.");
      }
      parameters.push(limit + 1);
      const result = await pool.query(
        `SELECT bars.provider_id,
                bars.instrument_id,
                bars.interval,
                bars.timestamp,
                bars.received_at,
                bars.open::text AS open,
                bars.high::text AS high,
                bars.low::text AS low,
                bars.close::text AS close,
                bars.volume::text AS volume
           FROM demo_data.market_data_fixtures AS bars
           INNER JOIN demo_data.datasets AS dataset
             ON dataset.id = bars.dataset_id
          WHERE bars.dataset_id = $1
            AND dataset.scope_id = $2
            AND dataset.synthetic IS TRUE
            AND dataset.provider_key = 'quant-market-data'
            AND dataset.removed_at IS NULL
            AND dataset.state IN ('ready', 'hidden')
            AND bars.instrument_id = $3
            AND bars.interval = $4${range}
          ORDER BY bars.timestamp ASC
          LIMIT $${parameters.length}`,
        parameters,
      );
      if (!Array.isArray(result.rows) || result.rows.length > limit) {
        throw new RangeError("Synthetic market-data fixture series exceeds the requested limit.");
      }
      if (result.rows.length === 0) {
        throw new Error("No enabled synthetic market-data fixtures were found for this dataset and scope.");
      }
      const bars = result.rows.map((row) => {
        if (
          row.provider_id !== "ODEI-SYNTHETIC" ||
          row.instrument_id !== instrumentId ||
          row.interval !== interval
        ) {
          throw new Error("Synthetic market-data fixture identity is invalid.");
        }
        const timestamp = iso(row.timestamp, "fixture timestamp");
        const receivedAt = iso(row.received_at, "fixture receivedAt");
        return {
          providerId: row.provider_id,
          instrumentId: row.instrument_id,
          interval: row.interval,
          timestamp,
          receivedAt,
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
          volume: row.volume,
          provenance: {
            providerId: row.provider_id,
            sourceTimestamp: timestamp,
            receivedAt,
          },
        };
      });
      return assessOhlcvSeriesIntegrity({ bars });
    },
  });
}
