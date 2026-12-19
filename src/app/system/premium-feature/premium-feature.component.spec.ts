import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DatePipe } from '@angular/common';
import { SettingsService } from 'app/settings/settings.service';
import { HttpClient } from '@angular/common/http';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { faWallet } from '@fortawesome/free-solid-svg-icons';

import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { PremiumFeatureComponent } from './premium-feature.component';

describe('PremiumFeatureComponent', () => {
  let component: PremiumFeatureComponent;
  let fixture: ComponentFixture<PremiumFeatureComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PremiumFeatureComponent,
        TranslateModule.forRoot()
      ],
      providers: [
        provideRouter([]),
        DatePipe,
        { provide: SettingsService, useValue: { dateFormat: 'dd MMMM yyyy', language: { code: 'en' } } },
        {
          provide: HttpClient,
          useValue: {
            get: () =>
              of({
                level: 'WARNING',
                plan: 'ANNUALLY',
                coveredUntil: '2027-01-14',
                daysLeft: 12,
                onExpiry: 'BLOCK_ALL',
                graceDays: 0
              })
          }
        },
        { provide: AuthenticationService, useValue: { getCredentials: () => ({ permissions: ['ALL_FUNCTIONS'] }) } }
      ]
    }).compileComponents();

    const library = TestBed.inject(FaIconLibrary);
    library.addIcons(faWallet);

    fixture = TestBed.createComponent(PremiumFeatureComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('offers Campaigns next to SMS', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('SMS');
    expect(text).toContain('Campaigns');
  });

  it('shows the subscription status on its card', () => {
    const card = fixture.nativeElement.querySelector('.status-pill');
    expect(fixture.nativeElement.textContent).toContain('Subscription');
    expect(card.classList).toContain('status-pill-warning');
    expect(card.textContent).toContain('labels.text.Subscription due in days');
  });
});
