import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookSlot, cancelVisit, createDemo } from '../src/demo.ts';
import { clinicWallet, doctorRecords, patientRecords, recordText, linkedRecords } from '../src/clinicRecords.ts';

test('the patient can filter reports by both clinic and type', () => {
  const labA = patientRecords('md', 'lab');
  const labB = patientRecords('md-2', 'lab');
  assert.equal(labA.length, 1);
  assert.equal(labB.length, 1);
  assert.equal(labA[0].branchId, 'md');
  assert.equal(labB[0].branchId, 'md-2');
  assert.notEqual(labA[0].id, labB[0].id);
  assert.deepEqual(patientRecords('all', 'document').map(item => item.branchId), ['md', 'md-2', 'north']);
  assert.match(recordText(labB[0]), /Филиал: MD-2/);
  assert.match(recordText(labB[0]), /Демонстрационный документ/);
});

test('a doctor can open a patient report only in an authorized active encounter', () => {
  const mdDoctor = { role: 'doctor', doctorId: 'sokolova' };
  const initial = createDemo();
  assert.equal(doctorRecords(initial, mdDoctor, 'md', 'visit-previous').length, 3);
  assert.deepEqual(doctorRecords(initial, mdDoctor, 'md-2', 'visit-previous'), []);
  assert.deepEqual(doctorRecords(initial, mdDoctor, 'md', 'unknown'), []);
  const booked = bookSlot(initial, 'patient', 'md-t-17-1000');
  assert.equal(booked.ok, true);
  assert.equal(doctorRecords(booked.data, mdDoctor, 'md', 'md-t-17-1000').length, 3);
  const cancelled = cancelVisit(booked.data, 'patient', 'md-t-17-1000');
  assert.equal(cancelled.ok, true);
  assert.deepEqual(doctorRecords(cancelled.data, mdDoctor, 'md', 'md-t-17-1000'), []);
  const other = bookSlot(initial, 'patient', 'md2-t-17-0930');
  assert.equal(other.ok, true);
  const md2Doctor = { role: 'doctor', doctorId: 'volkova' };
  const otherMd2Doctor = { role: 'doctor', doctorId: 'akhmetov' };
  assert.deepEqual(doctorRecords(other.data, md2Doctor, 'md-2', 'md2-t-17-0930').map(record => record.id), ['md2-lab-001', 'md2-visit-001']);
  assert.deepEqual(doctorRecords(other.data, md2Doctor, 'md', 'visit-previous'), []);
  assert.deepEqual(doctorRecords(other.data, mdDoctor, 'md-2', 'md2-t-17-0930'), []);
  assert.deepEqual(doctorRecords(other.data, otherMd2Doctor, 'md-2', 'md2-t-17-0930'), []);
  assert.deepEqual(doctorRecords(other.data, undefined, 'md-2', 'md2-t-17-0930'), []);
});

test('switching the clinic keeps payment rows and bonuses separate', () => {
  const md = clinicWallet('md');
  const md2 = clinicWallet('md-2');
  assert.equal(md.bonusBalance, 1150);
  assert.equal(md2.bonusBalance, 400);
  assert.deepEqual(md.payments.map(row => row.id), ['md-payment-01', 'md-payment-02']);
  assert.deepEqual(md2.payments.map(row => row.id), ['md2-payment-01']);
});

test('only the assigned visit and clinic can expose the two demo attachments',()=>{
  const initial=createDemo();
  const visit=initial.visits[0];
  const doctor={role:'doctor',doctorId:'sokolova'};
  const md=patientRecords('md','media');
  assert.equal(md.length,1);
  assert.equal(md[0].id,'md-study-001');
  assert.deepEqual(patientRecords('north','media'),[]);
  assert.deepEqual(patientRecords('md-2','media'),[]);
  assert.deepEqual(linkedRecords(visit).map(r=>r.id),['md-lab-001','md-visit-001','md-study-001']);
  assert.deepEqual(linkedRecords({...visit,id:'unrelated'}),[]);
  assert.deepEqual(linkedRecords({...visit,phase:'cancelled'}),[]);
  assert.deepEqual(linkedRecords({...visit,slot:{...visit.slot,doctorId:'omarov-north'}}),[]);
  assert.equal(doctorRecords(initial,doctor,'md',visit.id).some(r=>r.kind==='media'),true);
  assert.deepEqual(doctorRecords(initial,{role:'doctor',doctorId:'omarov-north'},'md',visit.id),[]);
});
