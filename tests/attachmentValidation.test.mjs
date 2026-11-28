import test from 'node:test';
import assert from 'node:assert/strict';
import { attachmentValidationError } from '../lib/attachmentValidation.ts';

const valid = {
  fileName: 'Cruz_Juan_MedicalCertificate.pdf',
  dataUrl: 'data:application/pdf;base64,JVBERi0x',
  firstName: 'Juan',
  lastName: 'Cruz',
};

test('rejects submission when attachment data is missing', () => {
  const error = attachmentValidationError({ ...valid, dataUrl: undefined });
  assert.equal(error, 'A supporting document is required.');
});

test('rejects submission when attachment filename is missing', () => {
  const error = attachmentValidationError({ ...valid, fileName: undefined });
  assert.equal(error, 'A supporting document is required.');
});

test('rejects attachment whose filename lacks the applicant names', () => {
  const error = attachmentValidationError({ ...valid, fileName: 'medical-certificate.pdf' });
  assert.match(error, /First Name and Last Name/);
});

test('rejects attachment when data URL is not base64 file payload', () => {
  const error = attachmentValidationError({ ...valid, dataUrl: 'not-a-data-url' });
  assert.equal(error, 'Attached file could not be read. Please try re-attaching it.');
});

test('accepts attachment whose filename has both applicant names in any order', () => {
  const error = attachmentValidationError({ ...valid, fileName: 'juan-cruz_medical.pdf' });
  assert.equal(error, null);
});

test('rejects attachment when filename lacks last name match', () => {
  const error = attachmentValidationError({ ...valid, fileName: 'Juan_medical.pdf' });
  assert.match(error, /First Name and Last Name/);
});

test('rejects attachment when applicant names are blank', () => {
  const error = attachmentValidationError({ ...valid, firstName: ' ', lastName: 'Cruz' });
  assert.match(error, /First Name and Last Name/);
});
