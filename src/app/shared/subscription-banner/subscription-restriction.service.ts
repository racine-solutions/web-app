/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Injectable, Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { BehaviorSubject } from 'rxjs';

import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { SubscriptionReadOnlyDialogComponent } from './subscription-read-only-dialog.component';

/** Codes Fineract returns (HTTP 403) once the RacinePay subscription has expired. */
export const SUBSCRIPTION_EXPIRED = 'error.msg.subscription.expired';
export const SUBSCRIPTION_READ_ONLY = 'error.msg.subscription.read.only';

/**
 * Shows the server's subscription refusals the way the plan asked: with "Block all sign-ins" the user is signed out
 * and the login page shows why; in read-only mode a dialog explains why the change was refused, instead of the usual
 * short alert.
 */
@Injectable({
  providedIn: 'root'
})
export class SubscriptionRestrictionService {
  private injector = inject(Injector);
  private router = inject(Router);
  private dialog = inject(MatDialog);

  /** Why sign-in is paused, for the login page; null when there is nothing to show. */
  readonly signInMessage$ = new BehaviorSubject<string | null>(null);

  private dialogOpen = false;

  /**
   * Handles a subscription refusal.
   * @returns true when the error was one, so the caller shows nothing else
   */
  handle(status: number, body: any): boolean {
    if (status !== 403) {
      return false;
    }
    const code = body?.userMessageGlobalisationCode || body?.errors?.[0]?.userMessageGlobalisationCode;
    const message: string = body?.defaultUserMessage || body?.errors?.[0]?.defaultUserMessage || '';
    if (code === SUBSCRIPTION_EXPIRED) {
      this.signInMessage$.next(message);
      // Looked up here, not injected: AuthenticationService itself goes through the HTTP interceptors
      const authentication = this.injector.get(AuthenticationService);
      if (authentication.isAuthenticated()) {
        authentication.logout().subscribe(() => this.router.navigate(['/login'], { replaceUrl: true }));
      }
      return true;
    }
    if (code === SUBSCRIPTION_READ_ONLY) {
      // Several refused calls from one screen show one dialog, not a stack of them
      if (!this.dialogOpen) {
        this.dialogOpen = true;
        this.dialog
          .open(SubscriptionReadOnlyDialogComponent, { data: { message }, maxWidth: '520px' })
          .afterClosed()
          .subscribe(() => (this.dialogOpen = false));
      }
      return true;
    }
    return false;
  }

  clearSignInMessage(): void {
    this.signInMessage$.next(null);
  }
}
