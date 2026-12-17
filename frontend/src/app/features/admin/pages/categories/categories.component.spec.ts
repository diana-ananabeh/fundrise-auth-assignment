import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CategoriesService } from '../../services/categories.service';
import { CategoriesComponent } from './categories.component';

describe('CategoriesComponent', () => {
  let fixture: ComponentFixture<CategoriesComponent>;
  let component: CategoriesComponent;

  const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
  );
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');

  const tech: CategoryResponse = { id: 1, name: 'Tech' };
  const health: CategoryResponse = { id: 2, name: 'Health' };

  const service = {
    getAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };

  const toast = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
  };

  function create(): void {
    fixture = TestBed.createComponent(CategoriesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: vi.fn(),
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: vi.fn(),
    });

    service.getAll.mockReturnValue(of([tech, health]));
    service.create.mockReset();
    service.update.mockReset();
    service.delete.mockReset();
    toast.showSuccess.mockReset();
    toast.showError.mockReset();

    await TestBed.configureTestingModule({
      imports: [CategoriesComponent],
      providers: [
        { provide: CategoriesService, useValue: service },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    if (originalShowModal) {
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', originalShowModal);
    }
    if (originalClose) {
      Object.defineProperty(HTMLDialogElement.prototype, 'close', originalClose);
    }
  });

  it('should load categories on init', () => {
    create();

    expect(service.getAll).toHaveBeenCalled();
    expect(component.categories()).toEqual([tech, health]);
    expect(component.loading()).toBe(false);
    expect(component.error()).toBeNull();
  });

  it('should surface load errors', () => {
    service.getAll.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { detail: 'Server unavailable' },
          }),
      ),
    );

    create();

    expect(component.error()).toBe('Server unavailable');
    expect(component.loading()).toBe(false);
  });

  it('should not create when name is empty or whitespace', () => {
    create();
    component.newName.set('   ');
    component.onCreate();

    expect(service.create).not.toHaveBeenCalled();
  });

  it('should create a category and clear the form', () => {
    const created: CategoryResponse = { id: 3, name: 'Arts' };
    service.create.mockReturnValue(of(created));

    create();
    component.newName.set('  Arts  ');
    component.onCreate();
    fixture.detectChanges();

    expect(service.create).toHaveBeenCalledWith({ name: 'Arts' });
    expect(component.categories().some((c) => c.id === 3)).toBe(true);
    expect(component.newName()).toBe('');
    expect(toast.showSuccess).toHaveBeenCalled();
    expect(component.creating()).toBe(false);
  });

  it('should show create API error without clearing the name', () => {
    service.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { detail: 'A category with this name already exists.' },
          }),
      ),
    );

    create();
    component.newName.set('Tech');
    component.onCreate();

    expect(component.createError()).toBe('A category with this name already exists.');
    expect(component.newName()).toBe('Tech');
  });

  it('should rename a category', () => {
    const updated: CategoryResponse = { id: 1, name: 'Technology' };
    service.update.mockReturnValue(of(updated));

    create();
    component.startEdit(tech);
    component.editName.set('  Technology  ');
    component.onSave();

    expect(service.update).toHaveBeenCalledWith(1, { name: 'Technology' });
    expect(component.categories().find((c) => c.id === 1)?.name).toBe('Technology');
    expect(component.editingId()).toBeNull();
    expect(toast.showSuccess).toHaveBeenCalled();
  });

  it('should not save an empty rename', () => {
    create();
    component.startEdit(tech);
    component.editName.set('   ');
    component.onSave();

    expect(service.update).not.toHaveBeenCalled();
  });

  it('should delete a category after confirmation', () => {
    service.delete.mockReturnValue(of(undefined));

    create();
    component.openDelete(health);
    component.confirmDelete();

    expect(service.delete).toHaveBeenCalledWith(2);
    expect(component.categories().some((c) => c.id === 2)).toBe(false);
    expect(component.deleteTarget()).toBeNull();
    expect(toast.showSuccess).toHaveBeenCalled();
  });

  it('should keep the category and show API message when delete conflicts', () => {
    service.delete.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { detail: 'Cannot delete a category that has campaigns.' },
          }),
      ),
    );

    create();
    component.openDelete(tech);
    component.confirmDelete();

    expect(component.deleteError()).toBe('Cannot delete a category that has campaigns.');
    expect(component.categories().some((c) => c.id === 1)).toBe(true);
    expect(component.deleteTarget()).not.toBeNull();
  });
});
