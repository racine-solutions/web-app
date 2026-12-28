import { DatePipe } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { SettingsService } from 'app/settings/settings.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { SystemService } from '../../system.service';
import { SmsWalletTransactionsComponent } from './sms-wallet-transactions.component';

describe('SmsWalletTransactionsComponent', () => {
  let component: SmsWalletTransactionsComponent;
  let fixture: ComponentFixture<SmsWalletTransactionsComponent>;
  let systemService: { getSmsWalletTransactions: jest.Mock };

  const mockTransactionsPage = {
    totalFilteredRecords: 2,
    pageItems: [
      {
        id: 8,
        amount: 100,
        smsCost: 50,
        smsCredit: 2,
        previousBalance: 4017,
        note: 'Top-up received from Allan via Mobile Money',
        createdOnUtc: '2026-05-05T18:39:23Z'
      },
      {
        id: 7,
        amount: 100,
        smsCost: 50,
        smsCredit: 2,
        previousBalance: 4015,
        note: 'Top-up received from Allan via Mobile Money',
        createdOnUtc: '2026-05-05T18:39:15Z',
        status: 'REVERSED' as const,
        reversalReason: 'Promised payment never came',
        reversedOnUtc: '2026-05-08T09:00:00Z'
      }
    ]
  };

  beforeEach(async () => {
    systemService = {
      getSmsWalletTransactions: jest.fn().mockReturnValue(of(mockTransactionsPage))
    };

    await TestBed.configureTestingModule({
      imports: [
        SmsWalletTransactionsComponent,
        TranslateModule.forRoot()
      ],
      providers: [
        // The date pipe needs the user's formats and DatePipe; without them the table stops at the first date cell
        DatePipe,
        {
          provide: SettingsService,
          useValue: { datetimeFormat: 'dd MMMM yyyy HH:mm', language: { code: 'en' } }
        },
        {
          provide: SystemService,
          useValue: systemService
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SmsWalletTransactionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load wallet transactions on init', () => {
    expect(systemService.getSmsWalletTransactions).toHaveBeenCalledWith(0, 10);
    expect(component.dataSource.data).toEqual(mockTransactionsPage.pageItems);
    expect(component.totalRows).toBe(2);
  });

  it('should load another page when paginator changes', () => {
    component.pageChanged({ pageIndex: 1, pageSize: 25, length: 2 } as any);

    expect(systemService.getSmsWalletTransactions).toHaveBeenLastCalledWith(25, 25);
  });

  it('should render wallet transactions table content', () => {
    const textContent = fixture.nativeElement.textContent;

    expect(textContent).toContain('Wallet Transactions');
    expect(textContent).toContain('Top-up received from Allan via Mobile Money');
    expect(textContent).toContain('SMS Credit');
    expect(textContent).not.toContain('SMS Cost');
    expect(component.displayedColumns).not.toContain('smsCost');
  });

  it('should handle request failure gracefully', () => {
    systemService.getSmsWalletTransactions.mockReturnValueOnce(throwError(() => new Error('failed')));

    component.loadWalletTransactions();

    expect(component.dataSource.data).toEqual([]);
    expect(component.totalRows).toBe(0);
    expect(component.isLoading).toBe(false);
  });

  it('marks a reversed top-up and shows why', () => {
    fixture.detectChanges();
    const reversed = (fixture.nativeElement as HTMLElement).querySelector('.reversed-row') as HTMLElement;
    expect(reversed).toBeTruthy();
    expect(reversed.textContent).toContain('Reversed');
    expect(reversed.textContent).toContain('Promised payment never came');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.status-active').length).toBe(1);
  });
});
