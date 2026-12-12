import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  availableSlots, bookSlot, cancelVisit, cancelledVisits, createDemo, doctors, doctorVisits, earliestAvailableSlot, markPatientUpdatesRead, patientVisits, startVisit, updateContact,
  rescheduleVisit, saveProtocol, upcomingVisits, visitHistory,
} from '../src/demo.ts';

import { decodeDemo, encodeDemo } from '../src/demoSnapshot.ts';
import { calendarMonthDays, findBookingDoctors } from '../src/bookingCatalog.ts';

const mdSlot = 'md-t-17-1000';
const md2Slot = 'md2-t-17-0930';
const fields = { observation: 'Демонстрационная запись', conclusion: 'Сценарий завершён' };

test('patient booking appears only in the corresponding doctor schedule and consumes a slot', () => {
  const initial = createDemo();
  assert.equal(bookSlot(initial, 'doctor', mdSlot).ok, false);
  const booking = bookSlot(initial, 'patient', mdSlot);
  assert.equal(booking.ok, true);
  assert.equal(patientVisits(booking.data)[0].id, mdSlot);
  assert.equal(doctorVisits(booking.data, 'md')[0].id, mdSlot);
  assert.deepEqual(doctorVisits(booking.data, 'md-2'), []);
  assert.equal(availableSlots(booking.data, 'sokolova').some(slot => slot.id === mdSlot), false);
  assert.equal(bookSlot(booking.data, 'patient', mdSlot).ok, false);
  assert.equal(bookSlot(booking.data, 'patient', 'unknown-slot').ok, false);
});

test('patient receives a published result and cannot see the draft', () => {
  const booking = bookSlot(createDemo(), 'patient', mdSlot);
  const draft = saveProtocol(booking.data, 'doctor', 'md', mdSlot, fields, 'draft');
  assert.equal(draft.ok, true);
  assert.equal(doctorVisits(draft.data, 'md')[0].protocol.status, 'draft');
  assert.equal(patientVisits(draft.data)[0].protocol, null);
  const published = saveProtocol(draft.data, 'doctor', 'md', mdSlot, fields, 'published');
  assert.equal(published.ok, true);
  assert.deepEqual(patientVisits(published.data)[0].protocol, { ...fields, status: 'published' });
  assert.equal(saveProtocol(published.data, 'doctor', 'md', mdSlot, fields, 'draft').ok, false);
});

test('another role and another branch cannot write a protocol', () => {
  const first = bookSlot(createDemo(), 'patient', mdSlot);
  const second = bookSlot(first.data, 'patient', md2Slot);
  assert.equal(second.ok, true);
  assert.equal(patientVisits(second.data)[0].id, md2Slot);
  assert.equal(doctorVisits(second.data, 'md').some(visit => visit.id === md2Slot), false);
  assert.equal(saveProtocol(second.data, 'doctor', 'md-2', md2Slot, fields, 'draft').ok, false);
  assert.equal(saveProtocol(second.data, 'doctor', 'md', md2Slot, fields, 'draft').ok, false);
  assert.equal(saveProtocol(second.data, 'patient', 'md', mdSlot, fields, 'draft').ok, false);
  assert.equal(saveProtocol(second.data, 'doctor', 'md', mdSlot, { ...fields, conclusion: ' ' }, 'published').ok, false);
});

test('upcoming visits are shown by appointment time and kept separate from history', () => {
  const early = bookSlot(createDemo(), 'patient', mdSlot);
  const late = bookSlot(early.data, 'patient', 'md-c-18-1500');
  const visits = patientVisits(late.data);
  assert.deepEqual(upcomingVisits(visits).map(visit => visit.id), [mdSlot, 'md-c-18-1500']);
  assert.deepEqual(visitHistory(visits).map(visit => visit.id), ['visit-previous']);
});

test('the first available appointment respects the catalog selection and compares both branches', () => {
  const therapists = doctors.filter(doctor => doctor.serviceId === 'therapy');
  const initial = createDemo();
  assert.equal(earliestAvailableSlot(initial, therapists)?.id, md2Slot);
  assert.equal(earliestAvailableSlot(initial, therapists.filter(doctor => doctor.branchId === 'md'))?.id, mdSlot);
  const booked = bookSlot(initial, 'patient', md2Slot);
  assert.equal(earliestAvailableSlot(booked.data, therapists)?.id, mdSlot);
  assert.equal(earliestAvailableSlot(initial, []), undefined);
});

test('moving a visit updates the shared schedule and releases the old slot', () => {
  const initial = bookSlot(createDemo(), 'patient', mdSlot);
  const target = 'md-t-17-1130';
  const moved = rescheduleVisit(initial.data, 'patient', mdSlot, target);
  assert.equal(moved.ok, true);
  assert.equal(patientVisits(moved.data)[0].id, mdSlot);
  assert.equal(doctorVisits(moved.data, 'md')[0].slot.id, target);
  assert.equal(availableSlots(moved.data, 'sokolova').some(slot => slot.id === target), false);

  const rebooked = bookSlot(moved.data, 'patient', mdSlot);
  assert.equal(rebooked.ok, true);
  assert.equal(new Set(rebooked.data.visits.map(visit => visit.id)).size, rebooked.data.visits.length);
  assert.deepEqual(upcomingVisits(patientVisits(rebooked.data)).map(visit => visit.slot.id), [mdSlot, target]);
});

test('moving a visit rejects another role, another doctor, an occupied time and a completed visit', () => {
  const first = bookSlot(createDemo(), 'patient', mdSlot);
  const occupied = bookSlot(first.data, 'patient', 'md-t-17-1130');
  const alternative = 'md-t-18-1430';
  assert.equal(rescheduleVisit(occupied.data, 'patient', mdSlot, 'md-t-17-1130').ok, false);
  assert.equal(rescheduleVisit(occupied.data, 'patient', mdSlot, md2Slot).ok, false);
  assert.equal(rescheduleVisit(occupied.data, 'doctor', mdSlot, alternative).ok, false);
  assert.equal(rescheduleVisit(occupied.data, 'patient', 'visit-previous', alternative).ok, false);
  assert.equal(rescheduleVisit(occupied.data, 'patient', 'unknown-appointment', alternative).ok, false);
  assert.equal(patientVisits(occupied.data).find(visit => visit.id === mdSlot).slot.id, mdSlot);
});

test('a patient cancellation is visible to both roles, releases only its slot and rejects later edits', () => {
  const booking = bookSlot(createDemo(), 'patient', mdSlot).data;
  assert.equal(cancelVisit(booking, 'doctor', mdSlot).ok, false);
  const cancelled = cancelVisit(booking, 'patient', mdSlot);
  assert.equal(cancelled.ok, true);
  assert.equal(cancelledVisits(patientVisits(cancelled.data))[0].phase, 'cancelled');
  assert.equal(doctorVisits(cancelled.data, 'md')[0].phase, 'cancelled');
  assert.equal(upcomingVisits(patientVisits(cancelled.data)).length, 0);
  assert.equal(cancelVisit(cancelled.data, 'patient', mdSlot).ok, false);
  assert.equal(saveProtocol(cancelled.data, 'doctor', 'md', mdSlot, fields, 'draft').ok, false);
  assert.equal(rescheduleVisit(cancelled.data, 'patient', mdSlot, 'md-t-17-1130').ok, false);
  const rebooked = bookSlot(cancelled.data, 'patient', mdSlot);
  assert.equal(rebooked.ok, true);
  assert.equal(new Set(rebooked.data.visits.map(visit => visit.id)).size, rebooked.data.visits.length);
});

test('only the assigned doctor can start a scheduled visit, then the patient sees it in progress', () => {
  const booking = bookSlot(createDemo(), 'patient', mdSlot).data;
  assert.equal(startVisit(booking, 'doctor', 'md-2', mdSlot).ok, false);
  assert.equal(startVisit(booking, 'patient', 'md', mdSlot).ok, false);
  const started = startVisit(booking, 'doctor', 'md', mdSlot);
  assert.equal(started.ok, true);
  assert.equal(upcomingVisits(patientVisits(started.data))[0].phase, 'in-progress');
  assert.equal(cancelVisit(started.data, 'patient', mdSlot).ok, false);
  const published = saveProtocol(started.data, 'doctor', 'md', mdSlot, fields, 'published');
  assert.equal(published.ok, true);
  assert.equal(visitHistory(patientVisits(published.data))[0].phase, 'completed');
});

test('a snapshot preserves published and cancelled visits and handles corrupted values safely', () => {
  const profile = updateContact(createDemo(), 'sample@example.com');
  assert.equal(profile.ok, true);
  assert.equal(updateContact(profile.data, 'bad-address').ok, false);
  const booked = bookSlot(profile.data, 'patient', mdSlot);
  const cancelled = cancelVisit(booked.data, 'patient', mdSlot);
  const persisted = encodeDemo(cancelled.data);
  assert.deepEqual(decodeDemo(persisted), cancelled.data);
  assert.throws(() => decodeDemo(JSON.stringify({ ...JSON.parse(persisted), version: 99 })));
  assert.throws(() => decodeDemo(persisted.replace('"slotId":"md-t-17-1000"', '"slotId":"unknown"')));
  const value = JSON.parse(persisted);
  value.visits.push(value.visits[0]);
  assert.throws(() => decodeDemo(JSON.stringify(value)));
});

test('patient notifications preserve original visit times and only announce published conclusions', () => {
  const booked = bookSlot(createDemo(), 'patient', mdSlot).data;
  const moved = rescheduleVisit(booked, 'patient', mdSlot, 'md-t-17-1130').data;
  assert.equal(moved.patientUpdates[0].slot.time, '11:30');
  assert.equal(moved.patientUpdates[1].slot.time, '10:00');
  const draft = saveProtocol(moved, 'doctor', 'md', mdSlot, fields, 'draft').data;
  assert.deepEqual(draft.patientUpdates, moved.patientUpdates);
  const done = saveProtocol(draft, 'doctor', 'md', mdSlot, fields, 'published').data;
  const other = bookSlot(done, 'patient', md2Slot).data;
  const cancelled = cancelVisit(other, 'patient', md2Slot).data;
  assert.deepEqual(cancelled.patientUpdates.map(item => item.kind), ['cancelled', 'booked', 'published', 'rescheduled', 'booked']);

  const newest = cancelled.patientUpdates[0].id;
  assert.equal(markPatientUpdatesRead(cancelled, 'doctor', newest).ok, false);
  const opened = markPatientUpdatesRead(cancelled, 'patient', newest).data;
  assert.equal(opened.patientUpdates[0].read, true);
  assert.equal(opened.patientUpdates[1].read, false);
  const both = markPatientUpdatesRead(opened, 'patient').data;
  assert.ok(both.patientUpdates.every(item => item.read));
  assert.deepEqual(decodeDemo(encodeDemo(both)), both);
});

test('existing version one data loads with an empty notifications list', () => {
  const current = bookSlot(createDemo(), 'patient', mdSlot).data;
  const legacy = JSON.parse(encodeDemo(current));
  delete legacy.patientUpdates;
  legacy.version = 1;
  const imported = decodeDemo(JSON.stringify(legacy));
  assert.deepEqual(imported.visits, current.visits);
  assert.deepEqual(imported.patientUpdates, []);
});

test('the home search matches names and specialties in the selected clinic', () => {
  assert.deepEqual(findBookingDoctors('all', '  терапЕвт ').map(doctor => doctor.id), ['sokolova', 'volkova']);
  assert.deepEqual(findBookingDoctors('md-2', 'кардио').map(doctor => doctor.id), ['akhmetov']);
  assert.deepEqual(findBookingDoctors('md-2', 'соколова'), []);
});

test('the appointment calendar aligns December dates and handles a leap month', () => {
  const december = calendarMonthDays('2026-12');
  assert.equal(december[0], null);
  assert.equal(december[1], '2026-12-01');
  assert.equal(december[17], '2026-12-17');
  assert.equal(december.length % 7, 0);
  assert.ok(calendarMonthDays('2028-02').includes('2028-02-29'));
});
