import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookSlot, cancelVisit, createDemo } from '../src/demo.ts';
import { clinicWallet, doctorRecords, patientRecords, recordText } from '../src/clinicRecords.ts';

test('the patient can filter reports by both clinic and type', () => {
  const labA = patientRecords('md', 'lab');
  const labB = patientRecords('md-2', 'lab');
  assert.equal(labA.length, 1);
  assert.equal(labB.length, 1);
  assert.equal(labA[0].branchId, 'md');
  assert.equal(labB[0].branchId, 'md-2');
  assert.notEqual(labA[0].id, labB[0].id);
  assert.equal(patientRecords('all', 'document').length, 2);
  assert.match(recordText(labB[0]), /Филиал: MD-2/);
  assert.match(recordText(labB[0]), /Демонстрационный документ/);
});

test('a doctor can open a patient report only in an authorized active encounter', () => {
  const initial = createDemo();
  assert.equal(doctorRecords(initial, 'md', 'visit-previous').length, 2);
  assert.deepEqual(doctorRecords(initial, 'md-2', 'visit-previous'), []);
  assert.deepEqual(doctorRecords(initial, 'md', 'unknown'), []);
  const booked = bookSlot(initial, 'patient', 'md-t-17-1000');
  assert.equal(booked.ok, true);
  assert.equal(doctorRecords(booked.data, 'md', 'md-t-17-1000').length, 2);
  const cancelled = cancelVisit(booked.data, 'patient', 'md-t-17-1000');
  assert.equal(cancelled.ok, true);
  assert.deepEqual(doctorRecords(cancelled.data, 'md', 'md-t-17-1000'), []);
});

test('switching the clinic keeps payment rows and bonuses separate', () => {
  const md = clinicWallet('md');
  const md2 = clinicWallet('md-2');
  assert.equal(md.bonusBalance, 1150);
  assert.equal(md2.bonusBalance, 400);
  assert.deepEqual(md.payments.map(row => row.id), ['md-payment-01', 'md-payment-02']);
  assert.deepEqual(md2.payments.map(row => row.id), ['md2-payment-01']);
});
