import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type { GenerateCampaignDraftResponse } from '../../../core/models/ai.models';
import { OwnerAiService } from './owner-ai.service';

describe('OwnerAiService', () => {
  let service: OwnerAiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(OwnerAiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('posts campaign draft request with SKIP_ERROR_TOAST and returns generated response', () => {
    const mockResponse: GenerateCampaignDraftResponse = {
      suggestedTitle: 'Solar Farm Sensor',
      suggestedShortTagline: 'Save water with solar soil sensors.',
      suggestedDescription: 'Full project pitch.',
      recommendedGoalAmount: 5000,
      suggestedCategoryName: 'Technology',
      suggestedRewardTiers: [
        {
          title: 'Early Bird',
          minimumPledgeAmount: 49,
          description: 'One sensor kit.',
          estimatedDeliveryDays: 45,
        },
      ],
    };

    let received: GenerateCampaignDraftResponse | undefined;

    service
      .generateDraft({
        ideaSummary: 'Solar farm sensor',
        categoryName: 'Technology',
        targetAmount: 5000,
        tone: 'Inspiring',
        availableCategories: ['Community', 'Education', 'Health', 'Environment', 'Technology'],
      })
      .subscribe((res) => {
        received = res;
      });

    const req = httpMock.expectOne(`${environment.apiUrl}/ai/campaign-draft`);
    expect(req.request.method).toBe('POST');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    expect(req.request.body.ideaSummary).toBe('Solar farm sensor');

    req.flush(mockResponse);

    expect(received).toEqual(mockResponse);
  });
});

