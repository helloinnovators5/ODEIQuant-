import { createJournalEntry } from "../modules/ledger.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ENTRY_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,63}$/;

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new TypeError(`${label} must be a UUID.`);
  }
  return value.toLowerCase();
}

function plainDataObject(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain data object.`);
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain symbols or accessors.`);
    }
  }
  return value;
}

function normalizeEntry(input) {
  plainDataObject(input, "Journal entry");
  if (!Array.isArray(input.postings) || input.postings.length < 2 || input.postings.length > 1_000) {
    throw new TypeError("A journal entry needs between 2 and 1000 postings.");
  }
  const keys = Reflect.ownKeys(input.postings);
  if (keys.length !== input.postings.length + 1 || keys.some((key) => typeof key !== "string")) {
    throw new TypeError("Journal postings must be a dense array without extra properties.");
  }
  for (let index = 0; index < input.postings.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(input.postings, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Journal postings cannot contain accessors or sparse entries.");
    }
    plainDataObject(descriptor.value, `Posting ${index}`);
  }
  const entry = createJournalEntry({
    entryId: input.entryId,
    postedAt: input.postedAt,
    reason: input.reason,
    postings: input.postings.map((posting) => ({
      account: posting.account,
      amountMinor: posting.amountMinor,
    })),
  });
  if (input.reversal === true) {
    if (typeof input.reversesEntryId !== "string" || !ENTRY_ID.test(input.reversesEntryId)) {
      throw new TypeError("A reversal must reference its original journal entry.");
    }
    const expectedReasonPrefix = "reversal: ";
    if (!entry.reason.startsWith(expectedReasonPrefix)) {
      throw new TypeError("A reversal must carry an explicit reversal reason.");
    }
    return Object.freeze({ ...entry, reversal: true, reversesEntryId: input.reversesEntryId });
  }
  if (input.reversesEntryId !== undefined) {
    throw new TypeError("A non-reversal journal entry cannot reference a reversed entry.");
  }
  return entry;
}

function validateReversal(entry, original) {
  if (!original || original.reversal === true || !Array.isArray(original.postings)) {
    throw new Error("The original journal entry is unavailable for reversal.");
  }
  if (
    entry.postings.length !== original.postings.length ||
    entry.postings.some(
      (posting, index) =>
        posting.account !== original.postings[index]?.account ||
        posting.amountMinor !== -original.postings[index]?.amountMinor,
    )
  ) {
    throw new Error("A reversal must exactly negate the original journal postings.");
  }
}

function readStoredLedgerRecord(record, scope) {
  const document = plainDataObject(record, "Stored ledger document");
  const entry = normalizeStoredEntry(document.entry);
  if (
    document.tenantId !== scope.tenantId ||
    document.workspaceId !== scope.workspaceId ||
    document.entryId !== entry.entryId ||
    document.postedAt !== entry.postedAt ||
    (scope.entryId !== undefined && document.entryId !== scope.entryId) ||
    (entry.reversal === true &&
      (document.reversal !== true || document.reversesEntryId !== entry.reversesEntryId)) ||
    (entry.reversal !== true &&
      (document.reversal === true || document.reversesEntryId !== undefined))
  ) {
    throw new Error("Stored ledger document scope or identity is invalid.");
  }
  return entry;
}

function readDenseRecords(value, label, maximum) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new Error(`${label} returned an invalid or oversized result set.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\\d*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be a dense own-data array.`);
  }
  const records = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain sparse entries.`);
    }
    records.push(descriptor.value);
  }
  return records;
}

function normalizeStoredEntry(value) {
  const entry = normalizeEntry(value);
  if (entry.reversal === true && typeof entry.reversesEntryId !== "string") {
    throw new TypeError("Stored reversal is missing its original entry reference.");
  }
  return entry;
}

/**
 * Append-only, tenant/workspace-scoped MongoDB journal storage.
 * No update or delete operation is exposed. Each entry is balanced before
 * insertion and identified by a unique scoped entry ID.
 */
export function createMongoLedgerStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.updateMany !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError(
      "A MongoDB collection implementing createIndex, updateMany, insertOne, findOne and find is required.",
    );
  }

  async function ensureIndexes() {
    // Backfill the index fields from the immutable journal payload before
    // enabling the unique partial index. This makes the invariant cover
    // reversals written by earlier schema versions as well as new records.
    await collection.updateMany({ "entry.reversal": true, reversal: { $ne: true } }, [
      {
        $set: {
          reversal: true,
          reversesEntryId: "$entry.reversesEntryId",
        },
      },
    ]);
    return Promise.all([
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, entryId: 1 },
        { unique: true, name: "uq_ledger_entry_scope_id" },
      ),
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, postedAt: 1, entryId: 1 },
        { name: "ix_ledger_scope_posted_entry" },
      ),
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, reversesEntryId: 1 },
        {
          unique: true,
          name: "uq_ledger_single_reversal_per_entry",
          partialFilterExpression: { reversal: true },
        },
      ),
    ]);
  }

  async function get({ tenantId, workspaceId, entryId } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      entryId: typeof entryId === "string" && ENTRY_ID.test(entryId) ? entryId : null,
    };
    if (!scope.entryId) throw new TypeError("entryId is invalid.");
    const record = await collection.findOne(scope);
    if (!record) return null;
    const entry = readStoredLedgerRecord(record, scope);
    if (entry.reversal === true) {
      const original = await collection.findOne({
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        entryId: entry.reversesEntryId,
      });
      if (!original) throw new Error("The original journal entry is missing for a stored reversal.");
      validateReversal(entry, readStoredLedgerRecord(original, {
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        entryId: entry.reversesEntryId,
      }));
    }
    return entry;
  }

  async function create({ tenantId, workspaceId, entry: input } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
    };
    const entry = normalizeEntry(input);
    if (entry.reversal === true) {
      const original = await collection.findOne({ ...scope, entryId: entry.reversesEntryId });
      if (!original) throw new Error("The original journal entry must exist before its reversal.");
      validateReversal(entry, readStoredLedgerRecord(original, {
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        entryId: entry.reversesEntryId,
      }));
      const priorReversal = await collection.findOne({
        ...scope,
        reversal: true,
        reversesEntryId: entry.reversesEntryId,
      });
      if (priorReversal) {
        return Object.freeze({
          status:
            JSON.stringify(
              readStoredLedgerRecord(priorReversal, {
                tenantId: scope.tenantId,
                workspaceId: scope.workspaceId,
                entryId: priorReversal.entryId,
              }),
            ) === JSON.stringify(entry)
              ? "replay"
              : "conflict",
          entry: readStoredLedgerRecord(priorReversal, {
            tenantId: scope.tenantId,
            workspaceId: scope.workspaceId,
            entryId: priorReversal.entryId,
          }),
        });
      }
    }
    const document = {
      ...scope,
      entryId: entry.entryId,
      postedAt: entry.postedAt,
      ...(entry.reversal === true ? { reversal: true, reversesEntryId: entry.reversesEntryId } : {}),
      entry,
      schemaVersion: 1,
      createdAt: new Date(),
    };
    try {
      await collection.insertOne(document);
      return Object.freeze({ status: "created", entry });
    } catch (error) {
      if (error?.code !== 11000) throw new Error("Ledger entry persistence failed.");
      const existing =
        (await collection.findOne({
          ...scope,
          entryId: entry.entryId,
        })) ??
        (entry.reversal === true
          ? await collection.findOne({
              ...scope,
              reversal: true,
              reversesEntryId: entry.reversesEntryId,
            })
          : null);
      if (!existing) throw new Error("Duplicate ledger entry winner could not be read.");
      return Object.freeze({
        status:
          JSON.stringify(
            readStoredLedgerRecord(existing, {
              tenantId: scope.tenantId,
              workspaceId: scope.workspaceId,
              entryId: existing.entryId,
            }),
          ) === JSON.stringify(entry)
            ? "replay"
            : "conflict",
        entry: readStoredLedgerRecord(existing, {
          tenantId: scope.tenantId,
          workspaceId: scope.workspaceId,
          entryId: existing.entryId,
        }),
      });
    }
  }

  async function list({ tenantId, workspaceId, limit = 250 } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
    };
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1_000) {
      throw new RangeError("Ledger list limit must be between 1 and 1000.");
    }
    const records = readDenseRecords(
      await collection.find(scope).sort({ postedAt: 1, entryId: 1 }).limit(limit).toArray(),
      "Ledger query",
      limit,
    );
    const entries = await Promise.all(
      records.map(async (record) => {
        const entry = readStoredLedgerRecord(record, scope);
        if (entry.reversal === true) {
          const original = await collection.findOne({
            tenantId: scope.tenantId,
            workspaceId: scope.workspaceId,
            entryId: entry.reversesEntryId,
          });
          if (!original) throw new Error("The original journal entry is missing for a stored reversal.");
          validateReversal(entry, readStoredLedgerRecord(original, {
            tenantId: scope.tenantId,
            workspaceId: scope.workspaceId,
            entryId: entry.reversesEntryId,
          }));
        }
        return entry;
      }),
    );
    return Object.freeze(entries);
  }

  return Object.freeze({ ensureIndexes, create, get, list });
}
