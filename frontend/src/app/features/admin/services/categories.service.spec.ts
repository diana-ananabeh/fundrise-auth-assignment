import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/categories`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(CategoriesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should GET all categories with SKIP_ERROR_TOAST', () => {
    const categories = [
      { id: 1, name: 'Tech' },
      { id: 2, name: 'Health' },
    ];

    service.getAll().subscribe((result) => {
      expect(result).toEqual(categories);
    });

    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush(categories);
  });

  it('should POST a new category', () => {
    const created = { id: 3, name: 'Arts' };

    service.create({ name: 'Arts' }).subscribe((result) => {
      expect(result).toEqual(created);
    });

    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Arts' });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush(created);
  });

  it('should PUT an updated category name', () => {
    const updated = { id: 1, name: 'Technology' };

    service.update(1, { name: 'Technology' }).subscribe((result) => {
      expect(result).toEqual(updated);
    });

    const req = httpMock.expectOne(`${apiUrl}/1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Technology' });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush(updated);
  });

  it('should DELETE a category', () => {
    service.delete(2).subscribe((result) => {
      expect(result).toBeNull();
    });

    const req = httpMock.expectOne(`${apiUrl}/2`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush(null);
  });

  it('should propagate conflict errors on delete', () => {
    let status = 0;

    service.delete(1).subscribe({
      error: (err) => (status = err.status),
    });

    const req = httpMock.expectOne(`${apiUrl}/1`);
    req.flush(
      { detail: 'Cannot delete a category that has campaigns.' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(status).toBe(409);
  });
});
