/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { MatAnchor } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

/** Custom Imports */
import { environment } from '../../../environments/environment';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { BANNER_LEVELS, SubscriptionStatus, graceDaysLeft, statusTone } from './subscription-status.model';
import { SubscriptionStatusService } from './subscription-status.service';

/**
 * Warns every staff user as the institution's RacinePay due date gets close: blue from 30 days out, amber from 14 and
 * red for the last week, the grace period and read-only mode. It can't be dismissed and refreshes on the same timer as
 * the notifications tray. Only users who can read the subscription get the link to it.
 */
@Component({
  selector: 'mifosx-subscription-banner',
  templateUrl: './subscription-banner.component.html',
  styleUrls: ['./subscription-banner.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatAnchor,
    MatIcon
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionBannerComponent implements OnInit, OnDestroy {
  private subscriptionService = inject(SubscriptionStatusService);
  private changeDetector = inject(ChangeDetectorRef);

  /** Wait time between status calls, shared with the notifications tray (60 seconds by default). */
  waitTime = environment.waitTimeForNotifications || 60;
  /** Latest status; the banner shows from NOTICE onwards. */
  status: SubscriptionStatus | null = null;
  /** Timer for the next refresh. */
  timer: any;

  ngOnInit() {
    this.fetchStatus();
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }

  get visible(): boolean {
    return !!this.status && BANNER_LEVELS.includes(this.status.level);
  }

  get tone() {
    return statusTone(this.status?.level);
  }

  get icon(): string {
    if (this.status?.level === 'EXPIRED') {
      return 'lock';
    }
    return this.tone === 'info' ? 'info' : this.tone === 'warning' ? 'warning' : 'error';
  }

  /** What happens once restrictions start, for this institution's expiry setting. */
  get consequenceKey(): string {
    return this.status?.onExpiry === 'READ_ONLY'
      ? 'labels.text.Subscription consequence read only'
      : 'labels.text.Subscription consequence block';
  }

  /** Last-day wording when restrictions start the very next day. */
  get lastDayKey(): string {
    return this.status?.onExpiry === 'READ_ONLY'
      ? 'labels.text.Subscription last day read only'
      : 'labels.text.Subscription last day block';
  }

  /** Days of grace left, counting today. */
  get graceLeft(): number {
    return this.status ? graceDaysLeft(this.status) : 0;
  }

  /** "1 day" or "N days", as a translation key and count. */
  dayCountKey(count: number | undefined): string {
    return count === 1 ? 'labels.text.Subscription one day' : 'labels.text.Subscription day count';
  }

  /**
   * Fetches the status, then schedules the next fetch. A failed call (offline, or an older server without the
   * endpoint) keeps the banner as it was and is retried on the next tick.
   */
  fetchStatus() {
    clearTimeout(this.timer);
    this.subscriptionService.getStatus().subscribe({
      next: (status: SubscriptionStatus) => {
        this.status = status;
        this.changeDetector.markForCheck();
      },
      error: () => {}
    });
    this.timer = setTimeout(() => this.fetchStatus(), this.waitTime * 1000);
  }
}
