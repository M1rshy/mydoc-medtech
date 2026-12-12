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
