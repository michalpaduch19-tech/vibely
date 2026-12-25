export interface FirestoreConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

export class FirestoreRestError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = 'FIRESTORE_ERROR') {
    super(message);
    this.name = 'FirestoreRestError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface FirestoreDocResult {
  id: string;
  name: string;
  data: Record<string, unknown>;
}

type FirestoreJsonValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreJsonValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreJsonValue> } };

export interface FirestoreWrite {
  update?: {
    name: string;
    fields: Record<string, FirestoreJsonValue>;
  };
  delete?: string;
  updateMask?: {
    fieldPaths: string[];
  };
  currentDocument?: {
    exists: boolean;
  };
  updateTransforms?: Array<{
    fieldPath: string;
    setToServerValue: 'REQUEST_TIME';
  }>;
}

function getDbName(config: FirestoreConfig): string {
  return config.firestoreDatabaseId?.trim() || '(default)';
}

export function getDocumentsBasePath(config: FirestoreConfig): string {
  return `projects/${encodeURIComponent(config.projectId)}/databases/${encodeURIComponent(
    getDbName(config)
  )}/documents`;
}

export function getFullDocumentName(
  config: FirestoreConfig,
  collectionPath: string,
  docId: string
): string {
  return `${getDocumentsBasePath(config)}/${collectionPath}/${docId}`;
}

function getBaseUrl(config: FirestoreConfig): string {
  return `https://firestore.googleapis.com/v1/${getDocumentsBasePath(config)}`;
}

export function isIsoTimestampLike(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value);
}

export function toFirestoreValue(value: unknown): FirestoreJsonValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    if (Number.isInteger(value) && Number.isSafeInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: Number.isFinite(value) ? value : 0 };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FirestoreJsonValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function toFirestoreFields(
  obj: Record<string, unknown>
): Record<string, FirestoreJsonValue> {
  const fields: Record<string, FirestoreJsonValue> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      fields[key] = toFirestoreValue(val);
    }
  }
  return fields;
}

export function fromFirestoreValue(val: FirestoreJsonValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    const list = val.arrayValue?.values ?? [];
    return list.map((entry) => fromFirestoreValue(entry));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue?.fields ?? {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function parseRawDoc(raw: {
  name?: string;
  fields?: Record<string, FirestoreJsonValue>;
}): FirestoreDocResult | null {
  if (!raw?.name) return null;
  const parts = raw.name.split('/');
  const id = parts[parts.length - 1] || '';
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw.fields ?? {})) {
    data[k] = fromFirestoreValue(v);
  }
  return { id, name: raw.name, data };
}

function parseFirestoreErrorPayload(
  status: number,
  rawText: string
): FirestoreRestError {
  try {
    const parsed = JSON.parse(rawText) as {
      error?: { message?: string; status?: string };
    };
    const msg = parsed?.error?.message || `Firestore error (${status})`;
    const code = parsed?.error?.status || 'FIRESTORE_ERROR';
    return new FirestoreRestError(msg, status, code);
  } catch {
    return new FirestoreRestError(
      rawText || `Firestore request failed (${status})`,
      status
    );
  }
}

export async function getFirestoreDoc(
  config: FirestoreConfig,
  idToken: string,
  collectionPath: string,
  docId: string
): Promise<FirestoreDocResult | null> {
  const encodedCollection = collectionPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const url = `${getBaseUrl(config)}/${encodedCollection}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (res.status === 404) return null;
  const text = await res.text();
  if (!res.ok) {
    throw parseFirestoreErrorPayload(res.status, text);
  }
  const raw = JSON.parse(text) as {
    name?: string;
    fields?: Record<string, FirestoreJsonValue>;
  };
  return parseRawDoc(raw);
}

export async function runFirestoreQuery(
  config: FirestoreConfig,
  idToken: string,
  structuredQuery: Record<string, unknown>
): Promise<FirestoreDocResult[]> {
  const url = `${getBaseUrl(config)}:runQuery`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ structuredQuery }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw parseFirestoreErrorPayload(res.status, text);
  }
  const rows = JSON.parse(text) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreJsonValue> };
  }>;
  const results: FirestoreDocResult[] = [];
  for (const row of rows) {
    if (row.document) {
      const parsed = parseRawDoc(row.document);
      if (parsed) results.push(parsed);
    }
  }
  return results;
}

export async function runFirestoreChildQuery(
  config: FirestoreConfig,
  idToken: string,
  parentCollection: string,
  parentDocId: string,
  structuredQuery: Record<string, unknown>
): Promise<FirestoreDocResult[]> {
  const parentName = getFullDocumentName(config, parentCollection, parentDocId);
  const url = `https://firestore.googleapis.com/v1/${parentName}:runQuery`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ structuredQuery }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw parseFirestoreErrorPayload(res.status, text);
  }
  const rows = JSON.parse(text) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreJsonValue> };
  }>;
  const results: FirestoreDocResult[] = [];
  for (const row of rows) {
    if (row.document) {
      const parsed = parseRawDoc(row.document);
      if (parsed) results.push(parsed);
    }
  }
  return results;
}

export async function runFirestoreCountAggregation(
  config: FirestoreConfig,
  idToken: string,
  structuredQuery: Record<string, unknown>
): Promise<number> {
  const url = `${getBaseUrl(config)}:runAggregationQuery`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredAggregationQuery: {
        structuredQuery,
        aggregations: [
          {
            alias: 'total',
            count: {},
          },
        ],
      },
    }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw parseFirestoreErrorPayload(res.status, text);
  }
  const rows = JSON.parse(text) as Array<{
    result?: {
      aggregateFields?: {
        total?: FirestoreJsonValue;
      };
    };
  }>;
  for (const row of rows) {
    const val = fromFirestoreValue(row?.result?.aggregateFields?.total);
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  return 0;
}

export async function commitFirestoreWrites(
  config: FirestoreConfig,
  idToken: string,
  writes: FirestoreWrite[]
): Promise<void> {
  if (writes.length === 0) return;
  const url = `${getBaseUrl(config)}:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw parseFirestoreErrorPayload(res.status, text);
  }
}
