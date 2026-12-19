/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';

import { SKIP_GLOBAL_ERROR_HANDLER } from 'app/core/http/error-handler.interceptor';
import { SubscriptionDetails, SubscriptionReminders, SubscriptionStatus } from './subscription-status.model';

/**
 * Reads the institution's RacinePay subscription. Racine Solutions pushes it to Fineract, so these calls never reach
 * the BackOffice. Neither call raises the global error dialog: a failed check must never interrupt the user.
 */
@Injectable({
  providedIn: 'root'
})
export class SubscriptionStatusService {
  private http = inject(HttpClient);

  /** Level and dates for the banner; any signed-in user. */
  getStatus(): Observable<SubscriptionStatus> {
    return this.http.get<SubscriptionStatus>('/racine/subscription/status', { context: this.quiet() });
  }

  /** Status, payments, reminder contacts and how to renew; needs READ_TENANTSUBSCRIPTION. */
  getDetails(): Observable<SubscriptionDetails> {
    return this.http.get<SubscriptionDetails>('/racine/subscription', { context: this.quiet() });
  }

  /** Reminders sent to the contacts and those still to come; needs READ_TENANTSUBSCRIPTION. */
  getReminders(): Observable<SubscriptionReminders> {
    return this.http.get<SubscriptionReminders>('/racine/subscription/reminders', { context: this.quiet() });
  }

  private quiet(): HttpContext {
    return new HttpContext().set(SKIP_GLOBAL_ERROR_HANDLER, true);
  }
}
