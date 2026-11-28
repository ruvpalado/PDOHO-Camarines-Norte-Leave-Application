import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { state as sqlState } from './fakes/postgres.mjs';
import { state as dbState } from './fakes/db.mjs';
import { state as emailState } from './fakes/email.mjs';

const fakeUrl = (path) => new URL(path, import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@vercel/postgres') return { url: fakeUrl('./fakes/postgres.mjs'), shortCircuit: true };
    if (specifier === '@/lib/db') return { url: fakeUrl('./fakes/db.mjs'), shortCircuit: true };
    if (specifier === '@/lib/email') return { url: fakeUrl('./fakes/email.mjs'), shortCircuit: true };
    if (specifier === 'next/server') return nextResolve('next/server.js', context);
    if (specifier.startsWith('@/lib/')) {
      return { url: fakeUrl(`../${specifier.slice(2)}.ts`), shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const route = await import('../app/api/applications/route.ts');

function reset() {
  sqlState.insertError = null;
  sqlState.insertRows = [{ id: 42 }];
  sqlState.queryError = null;
  sqlState.queryRows = [];
  sqlState.calls.length = 0;
  dbState.ensureSchemaError = null;
  dbState.calls = 0;
  emailState.error = null;
  emailState.calls.length = 0;
}

function validBody() {
  return {
    lastName: 'Cruz',
    firstName: 'Juan',
    middleName: '',
    email: 'juan@example.com',
    dateFiled: '2026-01-10',
    position: 'Nurse',
    salary: '1000',
    leaveType: 'Sick Leave (SL)',
    detailsCategory: 'Outpatient',
    detailsSpecify: '',
    facilityName: 'BCHD',
    startDate: '2026-01-12',
    endDate: '2026-01-12',
    daysApplied: '1',
    commutation: 'Not Requested',
    attachmentFileName: 'Cruz_Juan_MedicalCertificate.pdf',
    attachmentMimeType: 'application/pdf',
    attachmentDataUrl: 'data:application/pdf;base64,JVBERi0x',
  };
}

const postRequest = (body) => ({ json: async () => body });
const getRequest = (query = '') => ({ nextUrl: { searchParams: new URLSearchParams(query) } });

async function quiet(fn) {
  const original = console.error;
  console.error = () => {};
  try {
    return await fn();
  } finally {
    console.error = original;
  }
}

test('POST returns 400 when request body is malformed JSON', async () => {
  reset();
  const req = {
    json: async () => {
      throw new SyntaxError('Unexpected token');
    },
  };

  const res = await quiet(() => route.POST(req));

  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'Invalid request body.');
  assert.equal(sqlState.calls.length, 0);
});

test('POST returns 400 when attachment filename is not a string', async () => {
  reset();
  const body = validBody();
  body.attachmentFileName = 123;

  const res = await quiet(() => route.POST(postRequest(body)));

  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'A supporting document is required.');
  assert.equal(sqlState.calls.length, 0);
});

test('POST rejects attachment larger than 3 MB before any DB write', async () => {
  reset();
  const body = validBody();
  body.attachmentDataUrl = `data:application/pdf;base64,${Buffer.alloc(3 * 1024 * 1024 + 1, 1).toString('base64')}`;

  const res = await route.POST(postRequest(body));

  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /too large/);
  assert.equal(sqlState.calls.length, 0);
});

test('POST rejects data URL with trailing newline at the strict parse step', async () => {
  reset();
  const body = validBody();
  body.attachmentDataUrl = 'data:application/pdf;base64,JVBERi0x\n';

  const res = await route.POST(postRequest(body));

  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'Attached file could not be read. Please try re-attaching it.');
  assert.equal(sqlState.calls.length, 0);
});

test('POST inserts pending application with attachment buffer and sends submission email', async () => {
  reset();
  const res = await route.POST(postRequest(validBody()));

  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { ok: true, id: 42, reference: 'LM-0042' });
  const insert = sqlState.calls.find((call) => call.values);
  assert.equal(insert.values[11], 'cruz|juan|');
  assert.ok(Buffer.isBuffer(insert.values[18]));
  assert.equal(emailState.calls.length, 1);
  assert.equal(emailState.calls[0].status, 'submitted');
  assert.equal(emailState.calls[0].reference, 'LM-0042');
});

test('POST returns 500 when DB insert throws', async () => {
  reset();
  sqlState.insertError = new Error('db down');

  const res = await quiet(() => route.POST(postRequest(validBody())));

  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, 'Could not submit the application. Please try again.');
  assert.equal(emailState.calls.length, 0);
});

test('POST returns 500 when submission email throws after insert', async () => {
  reset();
  emailState.error = new Error('email down');

  const res = await quiet(() => route.POST(postRequest(validBody())));

  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, 'Could not submit the application. Please try again.');
  assert.equal(sqlState.calls.length, 1);
});

test('GET rejects unknown status filter', async () => {
  reset();

  const res = await route.GET(getRequest('status=bogus'));

  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'Invalid status filter.');
  assert.equal(sqlState.calls.length, 0);
});

test('GET returns applications filtered by status', async () => {
  reset();
  sqlState.queryRows = [{ id: 1, status: 'pending' }];

  const res = await route.GET(getRequest('status=pending'));

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { applications: [{ id: 1, status: 'pending' }] });
  const query = sqlState.calls.find((call) => call.params);
  assert.deepEqual(query.params, ['pending']);
  assert.match(query.sql, /WHERE status = \$1/);
});

test('GET returns 500 when the applications query throws', async () => {
  reset();
  sqlState.queryError = new Error('query down');

  const res = await quiet(() => route.GET(getRequest()));

  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, 'Could not load applications.');
});
