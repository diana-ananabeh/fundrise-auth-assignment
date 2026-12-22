import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PublicFooterComponent } from './public-footer.component';

describe('PublicFooterComponent', () => {
  it('shows the site links and only the first six categories', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(PublicFooterComponent);
    const http = TestBed.inject(HttpTestingController);

    http
      .expectOne(`${environment.apiUrl}/categories`)
      .flush(Array.from({ length: 8 }, (_, i) => ({ id: i + 1, name: `Category ${i + 1}` })));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const hrefs = Array.from(root.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/', '/campaigns', '/about', '/register']));
    expect(hrefs.filter((h) => h?.startsWith('/campaigns?categoryId=')).length).toBe(6);
    expect(hrefs.some((h) => h?.startsWith('#') || h?.startsWith('mailto:'))).toBe(false);
    expect(root.textContent).toContain('Hopewell');
    http.verify();
  });
});
