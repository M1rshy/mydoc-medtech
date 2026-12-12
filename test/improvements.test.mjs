import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  appointmentPrice, availableSlots, bookSlot, cancelVisit, createDemo, doctorBranches,
  doctors, markPatientUpdatesRead, markScheduleRead, overlaps, patientVisits, rescheduleVisit,
  saveProtocol, scheduleUpdates, slots, startVisit, toggleFavorite, visitTime,
} from '../src/demo.ts';
import { encodeDemo, decodeDemo } from '../src/demoSnapshot.ts';
import { findBookingDoctors } from '../src/bookingCatalog.ts';
import { publishedText } from '../src/visitText.ts';
import { horizontalDrag, swipeTarget } from '../src/swipe.ts';

const primary = { role: 'doctor', doctorId: 'sokolova' };
const secondary = { role: 'doctor', doctorId: 'volkova' };
const patient = { role: 'patient' };
const a = 'md-t-17-1000';
const b = 'md2-t-17-0930';
const byId = id => slots.find(slot => slot.id === id);
const book = (data, id) => {
  const result = bookSlot(data, 'patient', id);
  assert.equal(result.ok, true);
  return result.data;
};

test('each demo clinician is limited to assigned branches, patient cannot list doctor branches', () => {
  assert.deepEqual(doctorBranches(primary).map(branch => branch.id), ['md']);
  assert.deepEqual(doctorBranches(secondary).map(branch => branch.id), ['md-2']);
  assert.deepEqual(doctorBranches(patient), []);
  assert.deepEqual(doctorBranches({ role: 'doctor', doctorId: 'unknown' }), []);
});

test('schedule changes are role scoped and read independently across app restarts', () => {
  let data = book(book(createDemo(), a), b);
  assert.equal(scheduleUpdates(data, undefined).length, 0);
  assert.equal(scheduleUpdates(data, patient).length, 0);
  assert.deepEqual(scheduleUpdates(data, primary).map(item => item.visit.id), [a]);
  const otherId = scheduleUpdates(data, secondary)[0].id;
  assert.equal(markScheduleRead(data, primary, otherId).ok, false);
  assert.equal(markScheduleRead(data, patient).ok, false);
  data = markScheduleRead(data, primary).data;
  assert.ok(scheduleUpdates(data, primary)[0].read);
  assert.equal(data.patientUpdates.some(item => item.read), false);
  data = markPatientUpdatesRead(data, 'patient').data;
  assert.equal(scheduleUpdates(data, secondary)[0].read, false);
  data = decodeDemo(encodeDemo(data));
  assert.ok(scheduleUpdates(data, primary)[0].read);
  assert.equal(scheduleUpdates(data, secondary)[0].read, false);
  assert.ok(data.patientUpdates.every(item => item.read));
});

test('rescheduling and cancellation leave a trace without giving access to a cancelled chart', () => {
  const initial = book(createDemo(), a);
  const moved = rescheduleVisit(initial, 'patient', a, 'md-t-17-1130').data;
  const changes = scheduleUpdates(moved, primary);
  assert.deepEqual(changes.map(item => item.kind), ['rescheduled', 'booked']);
  assert.equal(changes[1].slot.time, '10:00');
  assert.equal(changes[1].visit.slot.time, '11:30');
  const cancelled = cancelVisit(moved, 'patient', a).data;
  assert.ok(scheduleUpdates(cancelled, primary).every(item => item.visit.phase === 'cancelled'));
  assert.equal(startVisit(cancelled, primary, 'md', a).ok, false);
  assert.deepEqual(scheduleUpdates(cancelled, secondary), []);
});

test('duration prevents overlapping appointments across clinics and permits adjacent appointments', () => {
  const near = 'md2-c-18-1450';
  const start = 'md-t-18-1430';
  assert.equal(visitTime(byId(near)), '14:50–15:30');
  assert.equal(overlaps(byId(start), byId(near)), true);
  assert.equal(overlaps(byId(a), byId(b)), false);
  const first = book(createDemo(), near);
  assert.equal(availableSlots(first, 'sokolova').some(item => item.id === start), false);
  assert.equal(bookSlot(first, 'patient', start).ok, false);
  const following = book(first, a);
  assert.equal(rescheduleVisit(following, 'patient', a, start).ok, false);
  const freed = cancelVisit(following, 'patient', near).data;
  assert.equal(rescheduleVisit(freed, 'patient', a, start).ok, true);
  assert.equal(appointmentPrice(doctors[0]), 6500);
  assert.equal(appointmentPrice(doctors[2]), 5200);
});

test('draft recommendations stay private and published report can be exported', () => {
  const fields = { observation: ' Демо ', conclusion: ' Всё заполнено ', recommendations: ' Демо, пример ' };
  const initial = book(createDemo(), a);
  const draft = decodeDemo(encodeDemo(saveProtocol(initial, primary, 'md', a, fields, 'draft').data));
  assert.equal(patientVisits(draft)[0].protocol, null);
  assert.equal(publishedText(draft.visits[0]), '');
  assert.equal(saveProtocol(draft, primary, 'md', a, { ...fields, recommendations: 'x'.repeat(401) }, 'draft').ok, false);
  assert.equal(saveProtocol(draft, primary, 'md', a, { observation: ' ', conclusion: '' }, 'draft').ok, false);
  const result = decodeDemo(encodeDemo(saveProtocol(draft, primary, 'md', a, fields, 'published').data));
  const report = publishedText(patientVisits(result)[0]);
  assert.match(report, /Анна Соколова/);
  assert.match(report, /Рекомендации\nДемо, пример/);
  assert.deepEqual(scheduleUpdates(result, primary).map(item => item.kind), ['booked']);
  assert.deepEqual(result.patientUpdates.map(item => item.kind), ['published', 'booked']);
});

test('favorites, search by several words and migration from 0.7 do not change doctor rights', () => {
  const initial = book(createDemo(), b);
  assert.equal(toggleFavorite(initial, primary, 'volkova').ok, false);
  assert.equal(toggleFavorite(initial, patient, 'unknown').ok, false);
  const saved = decodeDemo(encodeDemo(toggleFavorite(initial, patient, 'volkova').data));
  assert.deepEqual(saved.favoriteDoctorIds, ['volkova']);
  assert.deepEqual(toggleFavorite(saved, patient, 'volkova').data.favoriteDoctorIds, []);
  assert.deepEqual(scheduleUpdates(saved, primary), []);
  assert.deepEqual(findBookingDoctors('all', ' терап  вОЛк ' ).map(d => d.id), ['volkova']);
  const old = JSON.parse(encodeDemo(saved));
  old.version = 2;
  delete old.favoriteDoctorIds;
  assert.deepEqual(decodeDemo(JSON.stringify(old)), initial);
  assert.throws(() => decodeDemo(JSON.stringify({ ...old, version: 3, favoriteDoctorIds: ['fake'] })));
});

test('swipes respect edges, short flicks and vertical scrolling', () => {
  assert.equal(horizontalDrag(-80, 7, 1), true);
  assert.equal(horizontalDrag(30, 49, 1), false);
  assert.equal(horizontalDrag(-80, 0, 2), false);
  assert.equal(swipeTarget(0, 4, 110, 0, 0, 390), 0);
  assert.equal(swipeTarget(3, 4, -115, 0, 0, 390), 3);
  assert.equal(swipeTarget(1, 4, -101, 2, 0, 390), 2);
  assert.equal(swipeTarget(1, 4, 30, 2, 0.8, 390), 0);
  assert.equal(swipeTarget(1, 4, 30, 2, 0, 390), 1);
  assert.equal(swipeTarget(1, 4, -105, 91, 0, 390), 1);
});
