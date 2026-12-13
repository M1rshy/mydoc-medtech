import assert from 'node:assert/strict';
import test from 'node:test';
import { bookSlot, createDemo, patientVisits } from '../src/demo.ts';
import { visitCalendarEvent, visitCalendarFile } from '../src/visitCalendar.ts';

test('calendar export preserves clinic time, duration, and location', () => {
  const booking = bookSlot(createDemo(), 'patient', 'md2-t-17-0930');
  assert.equal(booking.ok, true);
  const visit = patientVisits(booking.data).find(item => item.slot.id === 'md2-t-17-0930');
  assert.ok(visit);
  const event = visitCalendarEvent(visit);
  assert.equal(event.startDate.toISOString(), '2026-12-17T04:30:00.000Z');
  assert.equal(event.endDate.toISOString(), '2026-12-17T05:00:00.000Z');
  assert.equal(event.location, 'MD-2');
  const file = visitCalendarFile(visit, new Date('2026-12-12T03:00:00Z'));
  assert.match(file, /\r\nDTSTART:20261217T043000Z\r\nDTEND:20261217T050000Z\r\n/);
  assert.match(file, /\r\nLOCATION:MD-2\r\n/);
  assert.ok(file.endsWith('END:VCALENDAR\r\n'));
});

test('calendar reminders are optional, neutral and omit past triggers', () => {
  const visit = patientVisits(bookSlot(createDemo(), 'patient', 'north-c-17-1400').data)[0];
  const start = new Date('2026-12-13T00:00:00Z');
  const exportText = visitCalendarFile(visit, start, true);
  assert.ok(exportText.includes('TRIGGER:-PT48H'));
  assert.ok(exportText.includes('TRIGGER:-PT2H'));
  assert.equal((exportText.match(/BEGIN:VALARM/g) ?? []).length, 2);
  assert.ok(!exportText.split('BEGIN:VALARM')[1].includes('Омаров'));
  assert.ok(exportText.split('\r\n').every(s => Buffer.byteLength(s) <= 75));
  assert.deepEqual(visitCalendarEvent(visit, true, start).alarms.map(r => r.relativeOffset), [-2880, -120]);
  assert.deepEqual(visitCalendarEvent(visit, true, new Date('2026-12-16T18:00:00Z')).alarms.map(r => r.relativeOffset), [-120]);
  assert.deepEqual(visitCalendarEvent(visit, true, new Date('2026-12-17T07:00:00Z')).alarms, []);
  assert.equal(visitCalendarFile(visit, start).includes('BEGIN:VALARM'), false);
});
