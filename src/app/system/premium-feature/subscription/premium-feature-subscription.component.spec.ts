/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { DatePipe } from '@angular/common';
import { SettingsService } from 'app/settings/settings.service';
import { TranslateModule } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AuthenticationService } from 'app/core/authentication/authentication.service';

import { PremiumFeatureSubscriptionComponent } from './premium-feature-subscription.component';
import { SubscriptionDetails } from 'app/shared/subscription-banner/subscription-status.model';

describe('PremiumFeatureSubscriptionComponent', () => {
  let fixture: ComponentFixture<PremiumFeatureSubscriptionComponent>;
  let response: () => any;
  let reminders: () => any;
  const get = jest.fn((url: string, ..._args: any[]) => (url.endsWith('/reminders') ? reminders() : response()));

  const details: SubscriptionDetails = {
    status: {
      level: 'WARNING',
      plan: 'ANNUALLY',
      coveredFrom: '2026-01-15',
      coveredUntil: '2027-01-14',
      dueDate: '2027-01-15',
      daysLeft: 12,
      onExpiry: 'READ_ONLY',
      graceDays: 7,
      graceEndsOn: '2027-01-21',
      restrictedFrom: '2027-01-22',
      lastSyncedAt: '2027-01-03T02:00:00Z'
    },
    payments: [
      {
        reference: 'RCP-2026-0114',
        amount: 6000000,
        currency: 'UGX',
        paidOn: '2026-01-12',
        periodStart: '2026-01-15',
        periodEnd: '2027-01-14',
        method: 'MOBILE_MONEY',
        paidBy: 'Jane Namuli'
      }
    ],
    contacts: [
      { role: 'PRIMARY', fullName: 'Jane Namuli', email: 'jane@example-sacco.ug', mobile: '0785154434' },
      { role: 'SECONDARY', fullName: 'Peter Okello', email: 'finance@example-sacco.ug', mobile: '0785154434' }
    ],
    renewal: { amount: 6000000, currency: 'UGX', payTo: 'MTN MoMo merchant 123456', supportPhone: '0700 000 000' }
  };

  const render = (value: () => any) => {
    response = value;
    fixture = TestBed.createComponent(PremiumFeatureSubscriptionComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(async () => {
    get.mockClear();
    reminders = () => of({ enabled: true, sent: [], next: [] });
    await TestBed.configureTestingModule({
      imports: [
        PremiumFeatureSubscriptionComponent,
        TranslateModule.forRoot()
      ],
      providers: [
        provideRouter([]),
        DatePipe,
        { provide: SettingsService, useValue: { dateFormat: 'dd MMMM yyyy', language: { code: 'en' } } },
        { provide: HttpClient, useValue: { get } },
        { provide: AuthenticationService, useValue: { getCredentials: () => ({ permissions: ['ALL_FUNCTIONS'] }) } }
      ]
    }).compileComponents();
  });

  it('shows the period, payments, contacts and how to renew', () => {
    const page = render(() => of(details));
    expect(get.mock.calls[0][0]).toBe('/racine/subscription');
    expect(page.textContent).toContain('Annual plan');
    expect(page.textContent).toContain('RCP-2026-0114');
    expect(page.textContent).toContain('Peter Okello');
    expect(page.textContent).toContain('MTN MoMo merchant 123456');
    expect(page.querySelector('.summary-card').classList).toContain('tone-warning');
  });

  it('measures the latest paid period, not the whole run of back-to-back payments', () => {
    const twoYears: SubscriptionDetails = {
      ...details,
      status: { ...details.status, coveredFrom: '2025-01-15' },
      payments: [
        details.payments[0],
        { ...details.payments[0], reference: 'RCP-2025-0102', periodStart: '2025-01-15', periodEnd: '2026-01-14' }
      ]
    };
    render(() => of(twoYears));
    expect(fixture.componentInstance.periodStart).toBe('2026-01-15');
    expect(fixture.componentInstance.periodDays).toBe(365);
  });

  it('works out the period length and how much is used', () => {
    render(() => of(details));
    const component = fixture.componentInstance;
    expect(component.periodDays).toBe(365);
    expect(component.percentUsed).toBe(97);
  });

  it('explains that contacts sharing a number get one SMS', () => {
    const page = render(() => of(details));
    expect(fixture.componentInstance.reminderNumbers).toEqual(['256785154434']);
    expect(page.textContent).toContain('one SMS to 256785154434, the number they share');
    expect(page.textContent).toContain('one email to all 2 contacts');
  });

  it('counts addresses that differ only in case once, as the server does', () => {
    const page = render(() =>
      of({
        ...details,
        contacts: [
          ...details.contacts,
          { role: 'OTHER', fullName: 'Ann', email: 'JANE@example-sacco.ug', mobile: '0700000001' }
        ]
      })
    );
    expect(fixture.componentInstance.reminderEmails).toEqual([
      'jane@example-sacco.ug',
      'finance@example-sacco.ug'
    ]);
    expect(page.textContent).toContain('one email to all 2 contacts');
  });

  it('describes the grace period and read-only mode', () => {
    render(() => of(details));
    expect(fixture.componentInstance.expiryDescription).toContain('for 7 days after the due date');
    expect(fixture.componentInstance.expiryDescription).toContain('read-only');
  });

  it('says so when nothing has been received yet', () => {
    const page = render(() =>
      of({ status: { level: 'UNKNOWN', onExpiry: 'BLOCK_ALL', graceDays: 0 }, payments: [], contacts: [] })
    );
    expect(page.textContent).toContain('Nothing has been received from Racine Solutions yet');
    expect(page.textContent).toContain('No payments received yet');
  });

  it('offers to try again when the call fails', () => {
    const page = render(() => throwError(() => new Error('offline')));
    expect(page.textContent).toContain("Couldn't load the subscription");
  });

  it('lists the reminders sent and the next ones', () => {
    reminders = () =>
      of({
        enabled: true,
        sent: [
          {
            kind: 'DUE_16',
            dueDate: '2027-01-15',
            channel: 'SMS',
            recipient: '256785154434',
            status: 'FAILED',
            detail: 'HTTP 200 {"Status":"Failed"}',
            attempts: 1,
            createdAt: '2026-12-30T05:00:00Z',
            lastAttemptAt: '2026-12-30T05:00:00Z'
          },
          {
            kind: 'DUE_16',
            dueDate: '2027-01-15',
            channel: 'EMAIL',
            recipient: 'jane@example-sacco.ug, finance@example-sacco.ug',
            status: 'SENT',
            attempts: 1,
            createdAt: '2026-12-30T05:00:00Z',
            lastAttemptAt: '2026-12-30T05:00:00Z'
          }
        ],
        next: [
          { kind: 'DUE_9', sendOn: '2027-01-06' },
          { kind: 'DUE_DATE', sendOn: '2027-01-15' }
        ]
      });
    const page = render(() => of(details));
    expect(page.textContent).toContain('16 days before');
    expect(page.textContent).toContain('tried 1 of 3');
    expect(page.textContent).toContain('(9 days before)');
    expect(page.textContent).toContain('(due date)');
    expect(page.querySelectorAll('.reminder-sent').length).toBe(1);
  });

  it('says when reminders are off on the server', () => {
    reminders = () => of({ enabled: false, sent: [], next: [] });
    const page = render(() => of(details));
    expect(page.textContent).toContain('Reminders are switched off on this server');
  });

  it('still shows the page when the reminders call fails', () => {
    reminders = () => throwError(() => new Error('offline'));
    const page = render(() => of(details));
    expect(page.textContent).toContain('RCP-2026-0114');
    expect(page.textContent).not.toContain('Emails and SMS sent');
  });

  it('shows the balance owed and the price, paid and balance of a part-paid subscription', () => {
    const partPaid: SubscriptionDetails = {
      ...details,
      status: { ...details.status, outstanding: { balance: 1200000, currency: 'UGX' } },
      payments: [{ ...details.payments[0], amount: 1000000, amountDue: 2200000, waivedAmount: 0, balance: 1200000 }]
    };
    const page = render(() => of(partPaid));
    const text = page.textContent || '';
    expect(page.querySelector('.balance-note')?.textContent).toContain('Balance owed: UGX 1,200,000');
    expect(text).toContain('Price');
    expect(text).toContain('UGX 2,200,000');
    expect(page.querySelector('.balance-owed')?.textContent).toContain('UGX 1,200,000');
  });

  it('shows a waived balance as settled', () => {
    const waived: SubscriptionDetails = {
      ...details,
      payments: [{ ...details.payments[0], amount: 1000000, amountDue: 2200000, waivedAmount: 1200000, balance: 0 }]
    };
    const page = render(() => of(waived));
    expect(page.querySelector('.balance-note')).toBeNull();
    expect(page.querySelector('.balance-settled')?.textContent).toContain('Settled');
    expect(page.textContent).toContain('UGX 1,200,000 waived');
  });

  it('keeps one Amount column for payments made in full', () => {
    const page = render(() => of(details));
    expect(page.querySelector('.balance-note')).toBeNull();
    expect(page.textContent).not.toContain('Price');
  });
});
