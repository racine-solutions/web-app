/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

/** Explains, in full, why a change was refused while RacinePay is read-only. */
@Component({
  selector: 'mifosx-subscription-read-only-dialog',
  template: `
    <h2 mat-dialog-title class="read-only-title">
      <mat-icon>lock</mat-icon>
      RacinePay is read-only
    </h2>
    <mat-dialog-content>
      <p class="read-only-message">{{ data.message }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close cdkFocusInitial>OK</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .read-only-title {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .read-only-title mat-icon {
        color: #d32f2f;
      }

      .read-only-message {
        margin: 0;
        line-height: 1.5;
      }
    `
  ],
  imports: [
    MatDialogModule,
    MatButton,
    MatIcon
  ]
})
export class SubscriptionReadOnlyDialogComponent {
  data = inject<{ message: string }>(MAT_DIALOG_DATA);
}
