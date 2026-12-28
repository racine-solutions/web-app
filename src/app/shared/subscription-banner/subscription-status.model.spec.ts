/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  SubscriptionStatus,
  balanceOf,
  distinctReminderNumbers,
  outstandingBalance,
  priceOf,
  graceDaysLeft,
  isReadOnly,
  statusSummary,
  statusTone
} from './subscription-status.model';

const status = (overrides: Partial<SubscriptionStatus>): SubscriptionStatus => ({
  level: 'OK',
  onExpiry: 'BLOCK_ALL',
  graceDays: 0,
  ...overrides
});

describe('subscription status helpers', () => {
  it('sends one SMS to contacts who share a number, however it is written', () => {
    expect(
      distinctReminderNumbers([
        { mobile: '0785154434' },
        { mobile: '+256 785 154434' },
        { mobile: '785154434' }
      ])
    ).toEqual(['256785154434']);
  });

  it('sends one SMS to each different number and skips contacts without one', () => {
    expect(
      distinctReminderNumbers([
        { mobile: '0700000000' },
        { mobile: '0711111111' },
        { email: 'only@example.com' }
      ])
    ).toEqual([
      '256700000000',
      '256711111111'
    ]);
  });

  it('counts grace days left from the day the payment was due', () => {
    expect(graceDaysLeft(status({ level: 'GRACE', graceDays: 7, daysLeft: 0 }))).toBe(7);
    expect(graceDaysLeft(status({ level: 'GRACE', graceDays: 7, daysLeft: -6 }))).toBe(1);
    expect(graceDaysLeft(status({ level: 'EXPIRED', graceDays: 7, daysLeft: -9 }))).toBe(0);
  });

  it('is read-only only once expired with the read-only setting', () => {
    expect(isReadOnly(status({ level: 'EXPIRED', onExpiry: 'READ_ONLY' }))).toBe(true);
    expect(isReadOnly(status({ level: 'GRACE', onExpiry: 'READ_ONLY' }))).toBe(false);
    expect(isReadOnly(status({ level: 'EXPIRED' }))).toBe(false);
  });

  it('describes the status in a few words', () => {
    expect(statusSummary(status({ level: 'OK' })).key).toBe('labels.text.Subscription active');
    expect(statusSummary(status({ level: 'WARNING', daysLeft: 12 }))).toEqual({
      key: 'labels.text.Subscription due in days',
      params: { count: 12 }
    });
    expect(statusSummary(status({ level: 'CRITICAL', daysLeft: 1 })).key).toBe('labels.text.Subscription due tomorrow');
    expect(statusSummary(status({ level: 'EXPIRED', onExpiry: 'READ_ONLY' })).key).toBe(
      'labels.text.Subscription read only'
    );
    expect(statusSummary(null).key).toBe('labels.text.Subscription not received');
  });

  it('gets stronger in colour as the due date nears', () => {
    expect(statusTone('NOTICE')).toBe('info');
    expect(statusTone('WARNING')).toBe('warning');
    expect(statusTone('CRITICAL')).toBe('critical');
    expect(statusTone('UNKNOWN')).toBe('none');
  });

  it('reads a part-paid payment, and treats one from an older server as paid in full', () => {
    const base = { currency: 'UGX', periodStart: '2027-05-09', periodEnd: '2028-05-08' };
    const part = { ...base, amount: 1000000, amountDue: 2200000, waivedAmount: 0, balance: 1200000 };
    const old = { ...base, amount: 6000000 };
    expect(priceOf(part)).toBe(2200000);
    expect(balanceOf(part)).toBe(1200000);
    expect(priceOf(old)).toBe(6000000);
    expect(balanceOf(old)).toBe(0);
    expect(balanceOf({ ...base, amount: 700000, amountDue: 2200000, waivedAmount: 200000 })).toBe(1300000);
  });

  it('takes the amount owed from the status, or adds it up from the payments', () => {
    const base = { currency: 'UGX', periodStart: '2027-05-09', periodEnd: '2028-05-08' };
    const payments = [{ ...base, amount: 1000000, amountDue: 2200000, balance: 1200000 }];
    expect(outstandingBalance({ status: status({ outstanding: { balance: 500, currency: 'UGX' } }), payments })).toBe(
      500
    );
    expect(outstandingBalance({ status: status({}), payments })).toBe(1200000);
    expect(outstandingBalance(null)).toBe(0);
  });
});
