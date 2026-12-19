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
import { SKIP_GLOBAL_ERROR_HANDLER } from 'app/core/http/error-handler.interceptor';

import { SubscriptionBannerComponent } from './subscription-banner.component';
import { SubscriptionStatus } from './subscription-status.model';

describe('SubscriptionBannerComponent', () => {
  let fixture: ComponentFixture<SubscriptionBannerComponent>;
  let response: () => any;
  const get = jest.fn((..._args: any[]) => response());

  const status = (overrides: Partial<SubscriptionStatus>): SubscriptionStatus => ({
    level: 'OK',
    plan: 'ANNUALLY',
    coveredFrom: '2026-01-15',
    coveredUntil: '2027-01-14',
    dueDate: '2027-01-15',
    daysLeft: 40,
    onExpiry: 'BLOCK_ALL',
    graceDays: 0,
    restrictedFrom: '2027-01-15',
    ...overrides
  });

  const render = (value: () => any) => {
    response = value;
    fixture = TestBed.createComponent(SubscriptionBannerComponent);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.subscription-banner') as HTMLElement | null;
  };

  beforeEach(async () => {
    jest.useFakeTimers();
    get.mockClear();
    await TestBed.configureTestingModule({
      imports: [
        SubscriptionBannerComponent,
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

  afterEach(() => {
    fixture?.destroy();
    jest.useRealTimers();
  });

  it('stays hidden more than 30 days out', () => {
    expect(render(() => of(status({ level: 'OK' })))).toBeNull();
  });

  it('stays hidden before anything is received from Racine', () => {
    expect(render(() => of(status({ level: 'UNKNOWN', daysLeft: undefined })))).toBeNull();
  });

  it('is blue at NOTICE', () => {
    const banner = render(() => of(status({ level: 'NOTICE', daysLeft: 27 })));
    expect(banner.classList).toContain('info');
    expect(banner.classList).not.toContain('critical');
    expect(banner.textContent).toContain('labels.text.Subscription notice');
  });

  it('is amber at WARNING', () => {
    const banner = render(() => of(status({ level: 'WARNING', daysLeft: 12 })));
    expect(banner.classList).not.toContain('info');
    expect(banner.classList).not.toContain('critical');
    expect(banner.textContent).toContain('labels.text.Subscription warning detail');
  });

  it('is red for the last week, and says what happens for this institution', () => {
    const banner = render(() => of(status({ level: 'CRITICAL', daysLeft: 3, onExpiry: 'READ_ONLY' })));
    expect(banner.classList).toContain('critical');
    expect(banner.textContent).toContain('labels.text.Subscription consequence read only');
  });

  it('has its own wording on the last day', () => {
    const banner = render(() => of(status({ level: 'CRITICAL', daysLeft: 1 })));
    expect(banner.textContent).toContain('labels.text.Subscription last day title');
    expect(banner.textContent).toContain('labels.text.Subscription last day block');
  });

  it('gives the date restrictions start on the last day when there is grace', () => {
    const banner = render(() =>
      of(status({ level: 'CRITICAL', daysLeft: 1, graceDays: 7, restrictedFrom: '2027-01-22' }))
    );
    expect(banner.textContent).toContain('labels.text.Subscription last day detail');
    expect(banner.textContent).toContain('labels.text.Subscription consequence block');
  });

  it('counts the grace days left, today included', () => {
    const banner = render(() =>
      of(
        status({ level: 'GRACE', daysLeft: -3, graceDays: 7, graceEndsOn: '2027-01-21', restrictedFrom: '2027-01-22' })
      )
    );
    expect(banner.classList).toContain('critical');
    expect(fixture.componentInstance.graceLeft).toBe(4);
    expect(banner.textContent).toContain('labels.text.Subscription grace title');
  });

  it('shows the read-only message with a lock once expired in read-only mode', () => {
    const banner = render(() => of(status({ level: 'EXPIRED', daysLeft: -10, onExpiry: 'READ_ONLY' })));
    expect(banner.classList).toContain('critical');
    expect(banner.textContent).toContain('labels.text.Subscription read only title');
    expect(banner.querySelector('mat-icon').textContent).toContain('lock');
  });

  it('links to the subscription page for users who can read it', () => {
    const banner = render(() => of(status({ level: 'NOTICE', daysLeft: 27 })));
    expect(banner.querySelector('a').getAttribute('href')).toBe('/system/premium-feature/subscription');
  });

  it('asks for the call to skip the global error alert', () => {
    render(() => of(status({})));
    const options = (get.mock.calls[0] as any[])[1];
    expect(get.mock.calls[0][0]).toBe('/racine/subscription/status');
    expect(options.context.get(SKIP_GLOBAL_ERROR_HANDLER)).toBe(true);
  });

  it('keeps quiet and retries when the call fails', () => {
    expect(render(() => throwError(() => new Error('offline')))).toBeNull();
    jest.advanceTimersByTime(fixture.componentInstance.waitTime * 1000);
    expect(get).toHaveBeenCalledTimes(2);
  });
});
