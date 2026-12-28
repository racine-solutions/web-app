/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';

/** Custom Imports */
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import {
  SubscriptionDetails,
  SubscriptionPayment,
  SubscriptionReminders,
  balanceOf,
  distinctReminderNumbers,
  outstandingBalance,
  priceOf,
  graceDaysLeft,
  reminderLabel,
  statusSummary,
  statusTone
} from 'app/shared/subscription-banner/subscription-status.model';
import { SubscriptionStatusService } from 'app/shared/subscription-banner/subscription-status.service';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from one ISO date to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/**
 * The institution's RacinePay subscription: the period paid for, when payment is due, what happens on expiry, each
 * payment with the period it covered, and who gets the renewal reminders. Read-only: Racine Solutions manages it and
 * pushes it to Fineract.
 */
@Component({
  selector: 'mifosx-premium-feature-subscription',
  templateUrl: './premium-feature-subscription.component.html',
  styleUrls: ['./premium-feature-subscription.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    DatePipe,
    DecimalPipe,
    MatIcon,
    MatProgressBar
  ]
})
export class PremiumFeatureSubscriptionComponent implements OnInit {
  private subscriptionService = inject(SubscriptionStatusService);
  private changeDetector = inject(ChangeDetectorRef);

  details: SubscriptionDetails | null = null;
  /** Loaded on its own: if it fails the rest of the page still shows. */
  reminders: SubscriptionReminders | null = null;
  loading = true;
  failed = false;

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading = true;
    this.failed = false;
    this.subscriptionService.getDetails().subscribe({
      next: (details) => {
        this.details = details;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.failed = true;
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
    this.subscriptionService.getReminders().subscribe({
      next: (reminders) => {
        this.reminders = reminders;
        this.changeDetector.markForCheck();
      },
      error: () => {}
    });
  }

  reminderLabel(kind: string): string {
    return reminderLabel(kind);
  }

  priceOf(payment: SubscriptionPayment): number {
    return priceOf(payment);
  }

  balanceOf(payment: SubscriptionPayment): number {
    return balanceOf(payment);
  }

  /** What the institution still owes on part-paid subscriptions; zero when fully paid. */
  get owed(): number {
    return outstandingBalance(this.details);
  }

  get owedCurrency(): string {
    return this.status?.outstanding?.currency || this.details?.payments?.[0]?.currency || 'UGX';
  }

  /** True when any payment shows a price, so the table needs the Price and Balance columns. */
  get showsBalances(): boolean {
    return (this.details?.payments || []).some((p) => priceOf(p) !== p.amount || balanceOf(p) > 0 || !!p.waivedAmount);
  }

  /** Reminders still to come for the current due date. */
  get nextReminders(): { kind: string; sendOn: string }[] {
    return this.reminders?.next || [];
  }

  get status() {
    return this.details?.status;
  }

  get summary() {
    return statusSummary(this.status);
  }

  get tone() {
    return statusTone(this.status?.level);
  }

  /** Nothing has been received from Racine Solutions, or it holds no payment covering today. */
  get noSubscription(): boolean {
    return !this.status || this.status.level === 'UNKNOWN';
  }

  get planLabel(): string {
    return this.status?.plan === 'MONTHLY' ? 'Monthly plan' : 'Annual plan';
  }

  /**
   * Start of the paid period that ends on the covered-until date: the latest payment, not the whole run of back-to-back
   * payments, so "Covered from" and the progress bar match one period (a year or a month).
   */
  get periodStart(): string | undefined {
    const until = this.status?.coveredUntil;
    const current = (this.details?.payments || []).find((p) => p.periodEnd === until);
    return current?.periodStart ?? this.status?.coveredFrom;
  }

  /** Length of the current period in days, both ends included. */
  get periodDays(): number {
    const start = this.periodStart;
    const until = this.status?.coveredUntil;
    return start && until ? daysBetween(start, until) + 1 : 0;
  }

  /** Days of access left, never below zero. */
  get daysLeft(): number {
    return Math.max(0, this.status?.daysLeft ?? 0);
  }

  /** Share of the current period already used, 0 to 100. */
  get percentUsed(): number {
    if (!this.periodDays) {
      return 0;
    }
    const used = this.periodDays - this.daysLeft;
    return Math.min(100, Math.max(0, Math.round((used / this.periodDays) * 100)));
  }

  get graceLeft(): number {
    return this.status ? graceDaysLeft(this.status) : 0;
  }

  /** What happens after the due date, in words. */
  get expiryDescription(): string {
    const s = this.status;
    if (!s) {
      return '';
    }
    const action =
      s.onExpiry === 'READ_ONLY'
        ? 'RacinePay becomes read-only: staff can view records and run reports, but not post transactions or make changes'
        : 'nobody can sign in';
    if (s.graceDays > 0) {
      const days = s.graceDays === 1 ? '1 day' : `${s.graceDays} days`;
      return `Everything keeps working for ${days} after the due date. After that, ${action} until a payment is received.`;
    }
    return `From the due date, ${action} until a payment is received.`;
  }

  /** The numbers each reminder SMS goes to: one per distinct mobile number. */
  get reminderNumbers(): string[] {
    return distinctReminderNumbers(this.details?.contacts || []);
  }

  /** True when two or more contacts share one mobile number. */
  get sharedNumber(): boolean {
    const withMobile = (this.details?.contacts || []).filter((c) => !!c.mobile).length;
    return withMobile > 1 && this.reminderNumbers.length < withMobile;
  }

  /** Recipients of reminder emails, once each. */
  get reminderEmails(): string[] {
    const seen = new Set<string>();
    const emails: string[] = [];
    for (const contact of this.details?.contacts || []) {
      const email = contact.email?.trim();
      // Same rule as the server: addresses differing only in case get one email
      if (email && !seen.has(email.toLowerCase())) {
        seen.add(email.toLowerCase());
        emails.push(email);
      }
    }
    return emails;
  }

  /** Who each reminder reaches, in words. */
  get reminderSentence(): string {
    const emails = this.reminderEmails.length;
    const numbers = this.reminderNumbers;
    const parts: string[] = [];
    if (emails) {
      parts.push(emails === 1 ? 'one email to this contact' : `one email to all ${emails} contacts`);
    }
    if (numbers.length === 1) {
      parts.push(`one SMS to ${numbers[0]}${this.sharedNumber ? ', the number they share' : ''}`);
    } else if (numbers.length > 1) {
      parts.push(`one SMS to each of ${numbers.join(', ')}`);
    }
    const each = parts.length ? ` Each one is ${parts.join(' and ')}.` : '';
    return `Reminders start 30 days before the due date and repeat weekly.${each} Reminder SMS don't use your SMS credit.`;
  }

  methodLabel(method: string | undefined): string {
    return method
      ? method
          .replace(/_/g, ' ')
          .toLowerCase()
          .replace(/^\w/, (c) => c.toUpperCase())
      : '—';
  }

  roleLabel(role: string | undefined): string {
    return role ? role.charAt(0).toUpperCase() + role.slice(1).toLowerCase() : '—';
  }
}
