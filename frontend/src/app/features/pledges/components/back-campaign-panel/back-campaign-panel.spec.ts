import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { BackCampaignPanel } from './back-campaign-panel';
import { AuthService } from '../../../../core/auth/auth.service';
import { PledgesService } from '../../services/pledges.service';

import type { CampaignDetailsResponse } from '../../../../core/models/campaign.models';

import type { CreatePledgeResponse } from '../../../../core/models/pledge.models';

import type { Role } from '../../../../core/models/role';

describe('BackCampaignPanel', () => {
  let component: BackCampaignPanel;
  let fixture: ComponentFixture<BackCampaignPanel>;

  const loggedIn = signal(true);
  const role = signal<Role | null>('Backer');
  const session = signal({ id: 2 });

  const createPledge = vi.fn();

  const campaign: CampaignDetailsResponse = {
    id: 1,
    title: 'Test Campaign',
    summary: 'Test summary',
    story: 'Test story',
    coverImageUrl: null,
    categoryId: 1,
    categoryName: 'Technology',
    ownerName: 'Owner',
    ownerId: 1,
    goal: 1000,
    raisedAmount: 100,
    backersCount: 2,
    status: 'Live',
    endDate: null,
    rewardTiers: [
      {
        id: 10,
        title: 'Basic Reward',
        description: 'Basic reward description',
        minAmount: 50,
        limit: 10,
        claimedCount: 2,
        placesLeft: 8,
      },
      {
        id: 20,
        title: 'Sold Out Reward',
        description: 'Sold out reward description',
        minAmount: 100,
        limit: 5,
        claimedCount: 5,
        placesLeft: 0,
      },
    ],
    updates: [],
    isFollowing: false,
    percentFunded: 10,
    daysLeft: 20,
  };

  beforeEach(async () => {
    loggedIn.set(true);
    role.set('Backer');
    session.set({ id: 2 });

    createPledge.mockReset();

    createPledge.mockReturnValue(new Subject<CreatePledgeResponse>());

    await TestBed.configureTestingModule({
      imports: [BackCampaignPanel],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: loggedIn,
            role,
            session,
            checkExpiry: vi.fn(),
          },
        },
        {
          provide: PledgesService,
          useValue: { createPledge },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BackCampaignPanel);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('campaign', {
      ...campaign,
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should allow a Backer to back a Live campaign', () => {
    expect(component.canBack()).toBe(true);
  });

  it('should allow a CampaignOwner to back another campaign', () => {
    role.set('CampaignOwner');

    expect(component.canBack()).toBe(true);
  });

  it('should prevent visitors from submitting', () => {
    loggedIn.set(false);
    component.form.controls.amount.setValue(50);

    component.submit();

    expect(component.canBack()).toBe(false);
    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should prevent Admins from submitting', () => {
    role.set('Admin');
    component.form.controls.amount.setValue(50);

    component.submit();

    expect(component.canBack()).toBe(false);
    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should prevent owners from backing their own campaigns', () => {
    role.set('CampaignOwner');
    session.set({ id: 1 });

    component.form.controls.amount.setValue(50);
    component.submit();

    expect(component.isOwnCampaign()).toBe(true);
    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should prevent pledges for non-Live campaigns', () => {
    fixture.componentRef.setInput('campaign', {
      ...campaign,
      status: 'Failed',
    });

    component.form.controls.amount.setValue(50);
    component.submit();

    expect(component.canBack()).toBe(false);
    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should reject an empty amount', () => {
    component.submit();

    expect(component.form.invalid).toBe(true);
    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should reject a negative amount', () => {
    component.form.controls.amount.setValue(-10);

    component.submit();

    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should reject amounts below the selected tier minimum', () => {
    component.selectReward(10);
    component.form.controls.amount.setValue(25);

    component.submit();

    expect(component.form.controls.amount.hasError('min')).toBe(true);

    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should submit a pledge without a reward tier', () => {
    component.form.controls.amount.setValue(25);

    component.submit();

    expect(createPledge).toHaveBeenCalledWith({
      campaignId: 1,
      amount: 25,
      rewardTierId: null,
    });
  });

  it('should submit a pledge with an available reward tier', () => {
    component.form.controls.rewardTierId.setValue(10);
    component.form.controls.amount.setValue(50);

    component.submit();

    expect(createPledge).toHaveBeenCalledWith({
      campaignId: 1,
      amount: 50,
      rewardTierId: 10,
    });
  });

  it('should prevent selecting a sold-out reward tier', () => {
    component.form.controls.rewardTierId.setValue(20);
    component.form.controls.amount.setValue(100);

    component.submit();

    expect(createPledge).not.toHaveBeenCalled();
    expect(component.errorMessage()).toContain('no longer available');
  });

  it('should disable sold-out reward options in the UI', () => {
    const options = Array.from(
      fixture.nativeElement.querySelectorAll('option'),
    ) as HTMLOptionElement[];

    const soldOutOption = options.find((option) => option.textContent?.includes('Sold Out Reward'));

    expect(soldOutOption?.disabled).toBe(true);
  });

  it('should prevent duplicate submissions', () => {
    component.form.controls.amount.setValue(50);

    component.submit();
    component.submit();

    expect(createPledge).toHaveBeenCalledTimes(1);
    expect(component.submitting()).toBe(true);
  });

  it('should display API validation errors', () => {
    createPledge.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              detail: 'Validation failed.',
              errors: {
                Amount: ['Invalid pledge amount.'],
              },
            },
          }),
      ),
    );

    component.form.controls.amount.setValue(50);
    component.submit();

    expect(component.errorMessage()).toBe('Validation failed.');

    expect(component.form.controls.amount.errors?.['server']).toBe('Invalid pledge amount.');

    expect(component.submitting()).toBe(false);
  });

  it('should request a refresh after a 409 conflict', () => {
    const refreshSpy = vi.spyOn(component.refreshRequested, 'emit');

    createPledge.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              detail: 'Reward tier is full.',
            },
          }),
      ),
    );

    component.form.controls.rewardTierId.setValue(10);
    component.form.controls.amount.setValue(50);

    component.submit();

    expect(component.errorMessage()).toBe('Reward tier is full.');

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('refreshing', true);
    fixture.detectChanges();
    expect(component.needsRefresh()).toBe(true);

    component.submit();

    expect(createPledge).toHaveBeenCalledTimes(1);
  });

  it('should request a refresh when campaign status is stale', () => {
    const refreshSpy = vi.spyOn(component.refreshRequested, 'emit');

    createPledge.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              detail: 'Campaign is not Live.',
            },
          }),
      ),
    );

    component.form.controls.amount.setValue(50);
    component.submit();

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('refreshing', true);
    fixture.detectChanges();
    expect(component.needsRefresh()).toBe(true);
  });

  it.each([
    'https://example.com/checkout',
    'http://www.sandbox.paypal.com/checkout',
    'https://www.sandbox.paypal.com.evil.com/checkout',
    'javascript:alert(1)',
    'https://www.sandbox.paypal.com:8443/checkout',
    'invalid-url',
  ])('should reject unsafe approval URL: %s', (approvalUrl) => {
    createPledge.mockReturnValue(
      of({
        pledgeId: 1,
        gatewayReference: 'TEST-ORDER',
        approvalUrl,
      }),
    );

    component.form.controls.amount.setValue(50);
    component.submit();

    expect(component.errorMessage()).toBe('Invalid PayPal approval URL.');

    expect(component.redirecting()).toBe(false);
    expect(component.submitting()).toBe(false);
  });
  it('should disable the payment button while refreshing', () => {
    component.form.controls.amount.setValue(50);
    fixture.componentRef.setInput('refreshing', true);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    expect(component.needsRefresh()).toBe(true);

    component.submit();
    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should reset a sold-out reward while preserving the amount', () => {
    component.form.controls.amount.setValue(50);
    component.form.controls.rewardTierId.setValue(10);

    fixture.componentRef.setInput('campaign', {
      ...campaign,
      rewardTiers: campaign.rewardTiers.map((tier) =>
        tier.id === 10 ? { ...tier, placesLeft: 0, claimedCount: 10 } : tier,
      ),
    });

    fixture.detectChanges();

    expect(component.needsRefresh()).toBe(false);
    expect(component.form.controls.amount.value).toBe(50);
    expect(component.form.controls.rewardTierId.value).toBeNull();
    expect(component.errorMessage()).toContain('no longer available');
    expect(createPledge).not.toHaveBeenCalled();
  });

  it('should preserve form values and allow retry after refresh failure', () => {
    const refreshSpy = vi.spyOn(component.refreshRequested, 'emit');

    component.form.controls.amount.setValue(75);
    component.form.controls.rewardTierId.setValue(10);

    fixture.componentRef.setInput('refreshError', 'Refresh failed.');
    fixture.detectChanges();

    expect(component.form.controls.amount.value).toBe(75);
    expect(component.form.controls.rewardTierId.value).toBe(10);
    expect(component.needsRefresh()).toBe(true);

    component.submit();
    expect(createPledge).not.toHaveBeenCalled();

    const retryButton = fixture.nativeElement.querySelector(
      'button[type="button"]',
    ) as HTMLButtonElement;

    expect(retryButton.disabled).toBe(false);
    retryButton.click();

    expect(refreshSpy).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('refreshError', '');
    fixture.detectChanges();

    expect(component.needsRefresh()).toBe(false);
  });

  it('should restore the form when returning from PayPal through bfcache', () => {
    const refreshSpy = vi.spyOn(component.refreshRequested, 'emit');

    component.form.controls.amount.setValue(50);
    component.redirecting.set(true);
    component.form.disable();

    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));

    expect(component.redirecting()).toBe(false);
    expect(component.submitting()).toBe(false);
    expect(component.form.enabled).toBe(true);
    expect(component.form.controls.amount.value).toBe(50);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
  });

  it('should ignore a non-persisted pageshow event', () => {
    component.redirecting.set(true);
    component.form.disable();

    component.onPageShow(new PageTransitionEvent('pageshow', { persisted: false }));

    expect(component.redirecting()).toBe(true);
    expect(component.form.disabled).toBe(true);
  });

  it('should associate amount validation errors with the input', () => {
    component.form.controls.amount.setValue(-10);
    component.form.controls.amount.markAsTouched();
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#pledgeAmount');
    const errors = fixture.nativeElement.querySelector('#pledgeAmountErrors');

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('pledgeAmountErrors');
    expect(errors).not.toBeNull();
  });

  it('should raise the amount to the selected reward minimum', () => {
    component.form.controls.amount.setValue(25);
    component.selectReward(10);

    expect(component.selectedRewardTierId()).toBe(10);
    expect(component.form.controls.amount.value).toBe(50);
  });

  it('should preserve an amount above the reward minimum', () => {
    component.form.controls.amount.setValue(100);
    component.selectReward(10);

    expect(component.selectedRewardTierId()).toBe(10);
    expect(component.form.controls.amount.value).toBe(100);
  });

  it('should support clearing the reward without changing the amount', () => {
    component.selectReward(10);
    component.selectReward(null);

    expect(component.selectedRewardTierId()).toBeNull();
    expect(component.form.controls.amount.value).toBe(50);
  });

  it.each([20, 999])('should reject unavailable reward %s', (id) => {
    component.selectReward(id);

    expect(component.selectedRewardTierId()).toBeNull();
    expect(component.form.controls.amount.value).toBeNull();
  });

  it('should prevent reward selection for visitors', () => {
    loggedIn.set(false);
    component.selectReward(10);

    expect(component.selectedRewardTierId()).toBeNull();
  });

  it('should prevent reward selection for Admins', () => {
    role.set('Admin');
    component.selectReward(10);

    expect(component.selectedRewardTierId()).toBeNull();
  });

  it('should prevent reward selection for the campaign owner', () => {
    role.set('CampaignOwner');
    session.set({ id: 1 });
    component.selectReward(10);

    expect(component.selectedRewardTierId()).toBeNull();
  });

  it('should prevent reward changes while submitting', () => {
    component.selectReward(10);
    component.submit();
    component.selectReward(null);

    expect(component.selectedRewardTierId()).toBe(10);
    expect(component.submitting()).toBe(true);
  });

  it('should prevent reward changes while redirecting', () => {
    component.selectReward(10);
    component.redirecting.set(true);
    component.selectReward(null);

    expect(component.selectedRewardTierId()).toBe(10);
  });

  it('should prevent reward selection while refreshing', () => {
    fixture.componentRef.setInput('refreshing', true);
    fixture.detectChanges();

    component.selectReward(10);

    expect(component.selectedRewardTierId()).toBeNull();
  });

  it('should clear the selected reward signal after availability changes', () => {
    component.selectReward(10);

    fixture.componentRef.setInput('campaign', {
      ...campaign,
      rewardTiers: [],
    });

    fixture.detectChanges();

    expect(component.selectedRewardTierId()).toBeNull();
    expect(component.form.controls.amount.value).toBe(50);
  });
});
