/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/**
 * How close the institution is to its RacinePay due date. UNKNOWN (nothing received from Racine Solutions yet) and OK
 * hide the banner; NOTICE is blue, WARNING amber, CRITICAL and GRACE red; EXPIRED means the expiry action applies.
 */
export type SubscriptionLevel = 'UNKNOWN' | 'OK' | 'NOTICE' | 'WARNING' | 'CRITICAL' | 'GRACE' | 'EXPIRED';

/** What happens once the subscription has expired and any grace period is over. Set per institution by Racine. */
export type ExpiryAction = 'BLOCK_ALL' | 'READ_ONLY';

export type SubscriptionPlan = 'MONTHLY' | 'ANNUALLY';

/** From GET /racine/subscription/status (any signed-in user). Dates are ISO yyyy-MM-dd. */
export interface SubscriptionStatus {
  level: SubscriptionLevel;
  plan?: SubscriptionPlan;
  /** Start of the unbroken run of paid periods that covers today. */
  coveredFrom?: string;
  /** Last day of access paid for. */
  coveredUntil?: string;
  /** The day after coveredUntil: payment is due, and the grace period (if any) starts. */
  dueDate?: string;
  /** Days from today to the due date; zero or negative once it has passed. */
  daysLeft?: number;
  onExpiry: ExpiryAction;
  graceDays: number;
  /** Last day of the grace period; absent when there is no grace. */
  graceEndsOn?: string;
  /** First day the expiry action applies: the due date plus the grace days. */
  restrictedFrom?: string;
  /** When Fineract last received the subscription from Racine Solutions. */
  lastSyncedAt?: string;
  /** What is still owed on part-paid subscriptions; absent or null when nothing is owed. */
  outstanding?: { balance: number; currency?: string } | null;
}

export interface SubscriptionPayment {
  reference?: string;
  /** Paid so far. A subscription can be paid in parts, so this may be less than amountDue. */
  amount: number;
  /** Full price of the period; absent from servers older than part payments, when it equals amount. */
  amountDue?: number;
  /** Written off by Racine Solutions. */
  waivedAmount?: number;
  /** Still owed for this period. */
  balance?: number;
  currency: string;
  paidOn?: string;
  periodStart: string;
  periodEnd: string;
  plan?: string;
  method?: string;
  paidBy?: string;
}

/** Full price of a payment's period: amountDue, or the amount paid when the server doesn't send a price. */
export function priceOf(payment: SubscriptionPayment): number {
  return payment.amountDue ?? payment.amount;
}

/** What is still owed for a payment's period, never below zero. */
export function balanceOf(payment: SubscriptionPayment): number {
  if (payment.balance != null) {
    return Math.max(0, payment.balance);
  }
  return Math.max(0, priceOf(payment) - payment.amount - (payment.waivedAmount || 0));
}

/** The total owed, from the status when the server sends it, or else added up from the payments. */
export function outstandingBalance(
  details: { status?: SubscriptionStatus; payments?: SubscriptionPayment[] } | null
): number {
  if (!details) {
    return 0;
  }
  if (details.status?.outstanding) {
    return Math.max(0, details.status.outstanding.balance || 0);
  }
  return (details.payments || []).reduce((sum, p) => sum + balanceOf(p), 0);
}

/** A point of contact at the institution who receives renewal reminders. */
export interface SubscriptionContact {
  role?: string;
  fullName?: string;
  email?: string;
  mobile?: string;
}

/** How to renew, as sent by Racine Solutions. */
export interface SubscriptionRenewal {
  amount?: number;
  currency?: string;
  payTo?: string;
  supportName?: string;
  supportEmail?: string;
  supportPhone?: string;
}

/** From GET /racine/subscription (READ_TENANTSUBSCRIPTION). */
export interface SubscriptionDetails {
  status: SubscriptionStatus;
  payments: SubscriptionPayment[];
  contacts: SubscriptionContact[];
  renewal?: SubscriptionRenewal | null;
}

/** One renewal reminder email or SMS, from GET /racine/subscription/reminders. */
export interface SubscriptionReminderSent {
  kind: string;
  dueDate?: string;
  channel: 'EMAIL' | 'SMS';
  recipient: string;
  /** SENT, FAILED (tried again on the next run, up to three times), SKIPPED (not set up on the server) or SENDING. */
  status: 'SENT' | 'FAILED' | 'SKIPPED' | 'SENDING';
  detail?: string;
  attempts: number;
  createdAt?: string;
  lastAttemptAt?: string;
}

/** Whether the server sends reminders, the latest ones and those still to come. */
export interface SubscriptionReminders {
  enabled: boolean;
  sent: SubscriptionReminderSent[];
  next: { kind: string; sendOn: string }[];
}

/** A reminder's name in words, e.g. "9 days before" or "New subscription". */
export function reminderLabel(kind: string): string {
  const ahead = /^DUE_(\d+)$/.exec(kind || '');
  if (ahead) {
    return `${ahead[1]} days before`;
  }
  switch (kind) {
    case 'DUE_DATE':
      return 'Due date';
    case 'GRACE_END':
      return 'Grace period ended';
    case 'NEW_SUBSCRIPTION':
      return 'New subscription';
    default:
      return kind;
  }
}

/** Levels that show the banner. */
export const BANNER_LEVELS: SubscriptionLevel[] = [
  'NOTICE',
  'WARNING',
  'CRITICAL',
  'GRACE',
  'EXPIRED'
];

/** Days of grace still left, counting today: the due date has passed when daysLeft is zero or negative. */
export function graceDaysLeft(status: SubscriptionStatus): number {
  return Math.max(0, (status.graceDays || 0) + (status.daysLeft ?? 0));
}

/** True once the expiry action applies and the institution is in read-only mode. */
export function isReadOnly(status: SubscriptionStatus | null | undefined): boolean {
  return status?.level === 'EXPIRED' && status.onExpiry === 'READ_ONLY';
}

/**
 * The status in a few words, for the Premium card and the page header: "Active", "Due in 12 days", "Grace until…".
 * Returns a translation key and its parameters.
 */
export function statusSummary(status: SubscriptionStatus | null | undefined): {
  key: string;
  params?: Record<string, unknown>;
} {
  switch (status?.level) {
    case 'OK':
      return { key: 'labels.text.Subscription active' };
    case 'NOTICE':
    case 'WARNING':
    case 'CRITICAL':
      return status.daysLeft === 1
        ? { key: 'labels.text.Subscription due tomorrow' }
        : { key: 'labels.text.Subscription due in days', params: { count: status.daysLeft } };
    case 'GRACE':
      return { key: 'labels.text.Subscription in grace' };
    case 'EXPIRED':
      return status.onExpiry === 'READ_ONLY'
        ? { key: 'labels.text.Subscription read only' }
        : { key: 'labels.text.Subscription expired' };
    default:
      return { key: 'labels.text.Subscription not received' };
  }
}

/** Colour of the status pill and banner: info (blue), warning (amber), critical (red), ok (green) or none. */
export function statusTone(level: SubscriptionLevel | undefined): 'ok' | 'info' | 'warning' | 'critical' | 'none' {
  switch (level) {
    case 'OK':
      return 'ok';
    case 'NOTICE':
      return 'info';
    case 'WARNING':
      return 'warning';
    case 'CRITICAL':
    case 'GRACE':
    case 'EXPIRED':
      return 'critical';
    default:
      return 'none';
  }
}

/**
 * The numbers each reminder SMS goes to: contacts' mobiles in 256XXXXXXXXX form, once each, so two contacts sharing a
 * phone get one message. Mirrors the server, which sends the SMS.
 */
export function distinctReminderNumbers(contacts: SubscriptionContact[], countryCode = '256'): string[] {
  const numbers = new Set<string>();
  for (const contact of contacts || []) {
    let digits = (contact.mobile || '').replace(/\D/g, '');
    if (!digits) {
      continue;
    }
    if (digits.startsWith('0')) {
      digits = countryCode + digits.substring(1);
    } else if (!digits.startsWith(countryCode)) {
      digits = countryCode + digits;
    }
    numbers.add(digits);
  }
  return [...numbers];
}
