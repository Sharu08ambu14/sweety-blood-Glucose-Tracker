import test from 'node:test';
import assert from 'node:assert/strict';
import { validateReading } from './validation.js';

const today = new Date().toISOString().slice(0, 10);
const reading = { date: today, slot: 'morning', value: 100 };

test('validates required value and accepted range', () => {
  assert.equal(validateReading({ ...reading, value: '' }), 'Please enter a glucose value.');
  assert.equal(validateReading({ ...reading, value: 39 }), 'Value must be between 40 and 600 mg/dl.');
  assert.equal(validateReading({ ...reading, value: 601 }), 'Value must be between 40 and 600 mg/dl.');
  assert.equal(validateReading(reading), null);
});

test('rejects future dates and unknown slots', () => {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  assert.equal(validateReading({ ...reading, date: tomorrow }), 'Date cannot be in the future.');
  assert.equal(validateReading({ ...reading, slot: 'snack' }), 'Please select a valid time slot.');
  assert.equal(validateReading({ ...reading, date: '2026-02-31' }), 'Please enter a valid date.');
});
