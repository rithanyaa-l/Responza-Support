import { describe, expect, it } from 'vitest';
import type { Template } from '@/types/api';
import { buildReply, fillPlaceholders, SHOT_LINE } from './reply';

const fill = { customer: 'Priya', module: 'FIS', agent: 'Arun', ticket: '' };

describe('fillPlaceholders', () => {
  it('fills the ticket number when given', () => {
    expect(fillPlaceholders('Ticket: {ticket}', { ...fill, ticket: '1234' })).toBe('Ticket: #1234');
  });

  it('removes ticket references when no ticket number is given', () => {
    const out = fillPlaceholders('Hi {customer},\n\nWe logged this as ticket {ticket} today.\n\nTicket: {ticket}\n\nRegards,\n{agent}', fill);
    expect(out).not.toContain('{ticket}');
    expect(out).toContain('Hi Priya,');
    expect(out).toContain('as a ticket today');
    expect(out).toContain('Regards,\nArun');
  });
});

describe('buildReply', () => {
  const t = {
    customerReply: 'Hi {customer},\n\nPlease share:\n1. A screenshot of the issue\n2. The time it happened\n\nRegards,\n{agent}',
    debugNotes: '',
  } as Template;

  it('drops screenshot requests and thanks the customer when a screenshot is attached', () => {
    const r = buildReply(t, true, fill);
    expect(r.removed).toBe(true);
    expect(r.text).toContain(SHOT_LINE);
    expect(r.text).toContain('1. The time it happened');
    expect(r.text).not.toMatch(/screenshot of the issue/);
  });
});
