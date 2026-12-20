/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { of, Subject } from 'rxjs';

import { AuthenticationService } from 'app/core/authentication/authentication.service';
import {
  SUBSCRIPTION_EXPIRED,
  SUBSCRIPTION_READ_ONLY,
  SubscriptionRestrictionService
} from './subscription-restriction.service';

describe('SubscriptionRestrictionService', () => {
  let service: SubscriptionRestrictionService;
  let signedIn: boolean;
  let closed: Subject<void>;
  const logout = jest.fn(() => of(true));
  const navigate = jest.fn();
  const open = jest.fn(() => ({ afterClosed: () => closed }));

  const body = (code: string, message: string) => ({
    userMessageGlobalisationCode: code,
    defaultUserMessage: message,
    errors: [{ userMessageGlobalisationCode: code, defaultUserMessage: message }]
  });

  beforeEach(() => {
    signedIn = true;
    closed = new Subject<void>();
    logout.mockClear();
    navigate.mockClear();
    open.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthenticationService, useValue: { isAuthenticated: () => signedIn, logout } },
        { provide: Router, useValue: { navigate } },
        { provide: MatDialog, useValue: { open } }
      ]
    });
    service = TestBed.inject(SubscriptionRestrictionService);
  });

  it('signs the user out and keeps the reason for the login page when sign-in is blocked', () => {
    const message = "Example Sacco's RacinePay subscription expired on 15 Jan 2027. Sign-in is paused for all users.";
    expect(service.handle(403, body(SUBSCRIPTION_EXPIRED, message))).toBe(true);
    expect(service.signInMessage$.value).toBe(message);
    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login'], { replaceUrl: true });
  });

  it('only shows the reason on the login page when nobody is signed in', () => {
    signedIn = false;
    expect(service.handle(403, body(SUBSCRIPTION_EXPIRED, 'paused'))).toBe(true);
    expect(logout).not.toHaveBeenCalled();
    expect(service.signInMessage$.value).toBe('paused');
  });

  it('explains read-only mode in one dialog, however many calls were refused', () => {
    const message = "You can't post a loan repayment right now.";
    expect(service.handle(403, body(SUBSCRIPTION_READ_ONLY, message))).toBe(true);
    expect(service.handle(403, body(SUBSCRIPTION_READ_ONLY, message))).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
    expect((open.mock.calls[0] as any[])[1].data.message).toBe(message);
    closed.next();
    service.handle(403, body(SUBSCRIPTION_READ_ONLY, message));
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('leaves every other error to the usual alert', () => {
    expect(service.handle(403, body('error.msg.not.authorized', 'no'))).toBe(false);
    expect(service.handle(400, body(SUBSCRIPTION_READ_ONLY, 'no'))).toBe(false);
    expect(service.handle(403, null)).toBe(false);
  });

  it('clears the login message once the user tries again', () => {
    service.handle(403, body(SUBSCRIPTION_EXPIRED, 'paused'));
    service.clearSignInMessage();
    expect(service.signInMessage$.value).toBeNull();
  });
});
