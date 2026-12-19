/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/** Custom Imports */
import {
  SubscriptionStatus,
  statusSummary,
  statusTone
} from 'app/shared/subscription-banner/subscription-status.model';
import { SubscriptionStatusService } from 'app/shared/subscription-banner/subscription-status.service';

/**
 * Premium Feature component: SMS, Campaigns and the RacinePay subscription.
 */
@Component({
  selector: 'mifosx-premium-feature',
  templateUrl: './premium-feature.component.html',
  styleUrls: ['./premium-feature.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatIcon,
    FaIconComponent
  ]
})
export class PremiumFeatureComponent implements OnInit {
  private subscriptionService = inject(SubscriptionStatusService);
  private changeDetector = inject(ChangeDetectorRef);

  /** Shown as a pill on the Subscription card; stays null if the call fails. */
  status: SubscriptionStatus | null = null;

  ngOnInit() {
    this.subscriptionService.getStatus().subscribe({
      next: (status) => {
        this.status = status;
        this.changeDetector.markForCheck();
      },
      error: () => {}
    });
  }

  get summary() {
    return statusSummary(this.status);
  }

  get tone() {
    return statusTone(this.status?.level);
  }
}
