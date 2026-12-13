import { shouldReenter } from '../src/session.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appointmentPrice, availableSlots, cancelVisit, rescheduleVisit, bookSlot, branches, clinicOf, clinics, createDemo, doctorAssignments,
  doctorBranches, doctorPatientHistory, doctorVisits, markScheduleRead, patientVisits, saveProtocol,
  scheduleUpdates, selectDoctorBranch, startVisit,
} from '../src/demo.ts';
import { doctorLogins, findDemoSession } from '../src/demoAccess.ts';
import { findBookingDoctors } from '../src/bookingCatalog.ts';
import { clinicWallet, patientRecords, doctorRecords } from '../src/clinicRecords.ts';
import { decodeDemo, encodeDemo } from '../src/demoSnapshot.ts';
import { formFor, visibleSections } from '../src/protocolForm.ts';
import { publishedText } from '../src/visitText.ts';
import { horizontalDrag, swipePosition } from '../src/swipe.ts';

const account = doctorLogins.find(entry => entry.doctor.id === 'omarov');
const original = findDemoSession('doctor', account.phone, account.credential);
const north = selectDoctorBranch(original, 'north');
const mainVisit = 'md-c-18-1200';
const northVisit = 'north-c-17-1400';
const fields = { observation: 'Демо', conclusion: 'Готово' };
const data = bookSlot(bookSlot(createDemo(), 'patient', mainVisit).data, 'patient', northVisit).data;

test('two clinical organisations and three branches have separate schedules, records and wallets', () => {
  assert.equal(clinics.length, 2);
  assert.equal(branches.length, 3);
  assert.equal(clinicOf('md').clinic.id, clinicOf('md-2').clinic.id);
  assert.notEqual(clinicOf('md').clinic.id, clinicOf('north').clinic.id);
  assert.deepEqual(findBookingDoctors('north', 'терапевт'), []);
  const [assignment] = findBookingDoctors('all', 'омар сев кардио');
  assert.equal(assignment.id, 'omarov-north');
  assert.equal(appointmentPrice(assignment), 8200);
  assert.equal(availableSlots(createDemo(), assignment.id)[0].time, '14:00');
  assert.equal(availableSlots(createDemo(), 'omarov')[0].time, '12:00');
  assert.deepEqual(patientRecords('north').map(row => row.branchId), ['north', 'north']);
  assert.deepEqual(clinicWallet('north').payments.map(row => row.id), ['north-payment-01']);
  assert.equal(clinicWallet('north').bonusBalance, 250);
  assert.notEqual(clinicWallet('north').bonusBalance, clinicWallet('md').bonusBalance);
});

test('one login opens multiple assigned clinics, an unavailable branch can never be selected', () => {
  assert.equal(original.doctorId, 'omarov');
  assert.deepEqual(doctorBranches(original).map(site => site.id), ['md','north']);
  assert.deepEqual(doctorAssignments(north).map(a => a.id), ['omarov','omarov-north']);
  assert.deepEqual(selectDoctorBranch(north, 'md'), original);
  for (const role of [undefined, { role:'patient' }, { role:'doctor', doctorId:'sokolova' }, { role:'doctor', doctorId:'unknown' }]) {
    assert.equal(selectDoctorBranch(role, 'north'), undefined);
  }
  assert.equal(selectDoctorBranch(north, 'md-2'), undefined);
  assert.equal(selectDoctorBranch(original, 'md-2'), undefined);
  assert.deepEqual(doctorVisits(data, original, 'md').map(v => v.id), [mainVisit]);
  assert.deepEqual(doctorVisits(data, north, 'north').map(v => v.id), [northVisit]);
});

test('the same physician cannot edit, open files, or read notifications outside the active assignment', () => {
  assert.deepEqual(doctorRecords(data, north, 'md', mainVisit), []);
  assert.deepEqual(doctorRecords(data, original, 'north', northVisit), []);
  assert.ok(doctorRecords(data, north, 'north', northVisit).every(row => row.branchId === 'north'));
  assert.equal(doctorRecords(data, north, 'north', northVisit).length, 2);
  assert.equal(startVisit(data, original, 'north', northVisit).ok, false);
  assert.equal(saveProtocol(data, north, 'md', mainVisit, fields, 'published').ok, false);
  const start = startVisit(data, north, 'north', northVisit);
  const draft = saveProtocol(start.data, north, 'north', northVisit, fields, 'draft');
  assert.equal(patientVisits(draft.data).find(v => v.id === northVisit).protocol, null);
  const done = saveProtocol(draft.data, north, 'north', northVisit, fields, 'published').data;
  assert.deepEqual(doctorPatientHistory(done, original, 'md', mainVisit).map(row => row.id), ['visit-previous']);
  const row = patientVisits(decodeDemo(encodeDemo(done))).find(v => v.id === northVisit);
  assert.match(publishedText(row), /Север/);
  const mainChanges = scheduleUpdates(done, original);
  const northChanges = scheduleUpdates(done, north);
  assert.deepEqual(mainChanges.map(c => c.visit.id), [mainVisit]);
  assert.deepEqual(northChanges.map(c => c.visit.id), [northVisit]);
  assert.equal(markScheduleRead(done, original, northChanges[0].id).ok, false);
  const read = markScheduleRead(done, north).data;
  assert.equal(scheduleUpdates(read,north)[0].read, true);
  assert.equal(scheduleUpdates(read,original)[0].read, false);
  assert.ok(read.patientUpdates.every(item => !item.read));
});

test('drag progress follows finger, never moves more than a page or past either edge', () => {
  assert.equal(swipePosition(1,4,-195,390), 1.5);
  assert.equal(swipePosition(1,4,390,390), 0);
  assert.equal(swipePosition(2,4,-1200,390), 3);
  assert.equal(swipePosition(1,4,-100,0), 1);
  assert.ok(swipePosition(0,4,1000,320) >= -0.1);
  assert.ok(swipePosition(3,4,-1000,320) <= 3.1);
  assert.equal(horizontalDrag(16,30,1),false);
});

test('a draft belongs to a started visit and cannot be cancelled or moved by the patient', () => {
  const partial = saveProtocol(data, north, 'north', northVisit, {observation:'',conclusion:'',reason:'Причина'}, 'draft');
  const saved = decodeDemo(encodeDemo(partial.data));
  assert.equal(saved.visits[0].phase, 'in-progress');
  assert.equal(cancelVisit(saved,'patient',northVisit).ok, false);
  assert.equal(rescheduleVisit(saved,'patient',northVisit,'north-c-19-1030').ok,false);
  const old = JSON.parse(encodeDemo(saved));
  old.visits[0].phase = 'scheduled';
  assert.equal(decodeDemo(JSON.stringify(old)).visits[0].phase,'in-progress');
  assert.equal(publishedText(saved.visits[0]), '');
  assert.equal(patientVisits(saved)[0].protocol, null);
});

test('the patient file contains exactly the entries in the cardiology preview and rejects invalid fields', () => {
  const full = { ...fields, reason: 'Причина', instructions: 'Учебный текст', recommendations:'Демо' };
  const ready = saveProtocol(data, north, 'north', northVisit, full, 'published').data;
  const restored = decodeDemo(encodeDemo(ready));
  const visit = patientVisits(restored)[0];
  assert.equal(formFor(visit.slot).name, 'Консультация кардиолога');
  const shown = visibleSections(visit.slot, full);
  assert.equal(shown.length, 5);
  assert.ok(publishedText(visit).endsWith(shown.map(row => row.label+'\n'+row.value).join('\n\n') + '\n'));
  const old = JSON.parse(encodeDemo(ready));
  old.visits[0].protocol.instructions = ['wrong type'];
  assert.throws(() => decodeDemo(JSON.stringify(old)));
  assert.equal(saveProtocol(data, north, 'north', northVisit, {...full,reason:'a'.repeat(401)},'draft').ok,false);
  const therapy = bookSlot(data, 'patient', 'md-t-17-1000').data;
  assert.equal(saveProtocol(therapy, {role:'doctor',doctorId:'sokolova'}, 'md', 'md-t-17-1000',full,'draft').ok,false);
});

test('brief interruptions preserve a session and a long absence requires a fresh login', () => {
  assert.equal(shouldReenter(undefined, 900001), false);
  assert.equal(shouldReenter(100, 900099), false);
  assert.equal(shouldReenter(100, 900100), true);
  assert.equal(shouldReenter(900101, 100), true);
  assert.equal(shouldReenter(100, Number.NaN), true);
});
