import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { LanguageService } from '../../../../core/i18n/language.service';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';

import { CategoriesService } from '../../services/categories.service';
import { CategoriesComponent } from './categories.component';

describe('CategoriesComponent', () => {
  let fixture: ComponentFixture<CategoriesComponent>;
  let component: CategoriesComponent;

  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
  );

  const originalClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'close',
  );

  const tech: CategoryResponse = {
    id: 1,
    name: 'Tech',
  };

  const health: CategoryResponse = {
    id: 2,
    name: 'Health',
  };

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
    TestBed.inject(LanguageService).lang.set('en');

    fixture = TestBed.createComponent(CategoriesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');

    Object.defineProperty(
      HTMLDialogElement.prototype,
      'showModal',
      {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement): void {
          this.setAttribute('open', '');
        },
      },
    );

    Object.defineProperty(
      HTMLDialogElement.prototype,
      'close',
      {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement): void {
          this.removeAttribute('open');
        },
      },
    );

    service.getAll.mockReturnValue(of([tech, health]));

    await TestBed.configureTestingModule({
      imports: [CategoriesComponent],
      providers: [
        {
          provide: CategoriesService,
          useValue: service,
        },
        {
          provide: ToastService,
          useValue: toast,
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();

    TestBed.resetTestingModule();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    document.documentElement.lang = originalLang;
    document.documentElement.dir = originalDir;

    if (originalShowModal) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'showModal',
        originalShowModal,
      );
    } else {
      Reflect.deleteProperty(
        HTMLDialogElement.prototype,
        'showModal',
      );
    }

    if (originalClose) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'close',
        originalClose,
      );
    } else {
      Reflect.deleteProperty(
        HTMLDialogElement.prototype,
        'close',
      );
    }

    vi.restoreAllMocks();
  });

  // Loading and errors

  it('should load categories on init', () => {
    create();

    expect(service.getAll).toHaveBeenCalledTimes(1);
    expect(component.categories()).toEqual([tech, health]);
    expect(component.loading()).toBe(false);
    expect(component.error()).toBeNull();
  });

  it('should surface load errors and allow retry', () => {
    service.getAll
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              error: {
                detail: 'Server unavailable',
              },
            }),
        ),
      )
      .mockReturnValueOnce(of([tech, health]));

    create();

    expect(component.error()).toBe('Server unavailable');
    expect(component.loading()).toBe(false);

    component.reload();

    expect(service.getAll).toHaveBeenCalledTimes(2);
    expect(component.error()).toBeNull();
    expect(component.categories()).toEqual([tech, health]);
  });

  // Category creation

  it('should not create when name is empty or whitespace', () => {
    create();

    component.newName.set('   ');
    component.onCreate();

    expect(service.create).not.toHaveBeenCalled();
  });

  it('should prevent category creation while initial load is in progress', () => {
    const load$ = new Subject<CategoryResponse[]>();

    service.getAll.mockReturnValue(load$.asObservable());

    create();

    expect(component.loading()).toBe(true);

    component.newName.set('Arts');
    component.onCreate();

    expect(service.create).not.toHaveBeenCalled();

    load$.next([tech, health]);
    load$.complete();

    expect(component.loading()).toBe(false);
  });

  it('should prevent duplicate submissions while create request is pending', () => {
    const create$ = new Subject<CategoryResponse>();

    service.create.mockReturnValue(create$.asObservable());

    create();

    component.newName.set('Arts');

    component.onCreate();
    component.onCreate();

    expect(service.create).toHaveBeenCalledTimes(1);
    expect(component.creating()).toBe(true);

    component.reload();

    expect(service.getAll).toHaveBeenCalledTimes(1);

    create$.next({
      id: 3,
      name: 'Arts',
    });
    create$.complete();

    expect(component.creating()).toBe(false);
    expect(component.newName()).toBe('');
  });

  it('should create a category and clear the form', () => {
    const created: CategoryResponse = {
      id: 3,
      name: 'Arts',
    };

    service.create.mockReturnValue(of(created));

    create();

    component.newName.set('  Arts  ');
    component.onCreate();
    fixture.detectChanges();

    expect(service.create).toHaveBeenCalledWith({
      name: 'Arts',
    });
    expect(
      component.categories().some(
        (category) => category.id === 3,
      ),
    ).toBe(true);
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
            error: {
              detail: 'A category with this name already exists.',
            },
          }),
      ),
    );

    create();

    component.newName.set('Tech');
    component.onCreate();

    expect(component.createError()).toBe(
      'A category with this name already exists.',
    );
    expect(component.newName()).toBe('Tech');
  });

  // Category editing

  it('should rename a category and exit edit mode cleanly', () => {
    const updated: CategoryResponse = {
      id: 1,
      name: 'Technology',
    };

    service.update.mockReturnValue(of(updated));

    create();

    component.startEdit(tech);
    component.editName.set('  Technology  ');
    component.onSave();

    expect(service.update).toHaveBeenCalledWith(1, {
      name: 'Technology',
    });
    expect(
      component.categories().find(
        (category) => category.id === 1,
      )?.name,
    ).toBe('Technology');
    expect(component.editingId()).toBeNull();
    expect(component.editName()).toBe('');
    expect(component.saving()).toBe(false);
    expect(toast.showSuccess).toHaveBeenCalled();
  });

  it('should preserve edit mode and input when rename fails', () => {
    service.update.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              detail: 'Category name already exists.',
            },
          }),
      ),
    );

    create();

    component.startEdit(tech);
    component.editName.set('Health');
    component.onSave();

    expect(component.editingId()).toBe(1);
    expect(component.editName()).toBe('Health');
    expect(component.editError()).toBe(
      'Category name already exists.',
    );
    expect(component.saving()).toBe(false);
  });

  it('should prevent duplicate submissions while update request is pending', () => {
    const update$ = new Subject<CategoryResponse>();

    service.update.mockReturnValue(update$.asObservable());

    create();

    component.startEdit(tech);
    component.editName.set('Technology');

    component.onSave();
    component.onSave();

    expect(service.update).toHaveBeenCalledTimes(1);
    expect(component.saving()).toBe(true);

    update$.next({
      id: 1,
      name: 'Technology',
    });
    update$.complete();

    expect(component.saving()).toBe(false);
    expect(component.editingId()).toBeNull();
  });

  it('should not save an empty rename', () => {
    create();

    component.startEdit(tech);
    component.editName.set('   ');
    component.onSave();

    expect(service.update).not.toHaveBeenCalled();
  });

  // Category deletion

  it('should cancel delete without making an API request', () => {
    create();

    component.openDelete(health);

    expect(component.deleteTarget()).toEqual(health);

    component.closeDelete();

    expect(component.deleteTarget()).toBeNull();
    expect(service.delete).not.toHaveBeenCalled();
  });

  it('should prevent duplicate submissions while delete request is pending', () => {
    const delete$ = new Subject<void>();

    service.delete.mockReturnValue(delete$.asObservable());

    create();

    component.openDelete(health);

    component.confirmDelete();
    component.confirmDelete();

    expect(service.delete).toHaveBeenCalledTimes(1);
    expect(component.deleting()).toBe(true);

    delete$.next(undefined);
    delete$.complete();

    expect(component.deleting()).toBe(false);
    expect(component.deleteTarget()).toBeNull();
  });

  it('should delete a category after confirmation', () => {
    service.delete.mockReturnValue(of(undefined));

    create();

    component.openDelete(health);
    component.confirmDelete();

    expect(service.delete).toHaveBeenCalledWith(2);
    expect(
      component.categories().some(
        (category) => category.id === 2,
      ),
    ).toBe(false);
    expect(component.deleteTarget()).toBeNull();
    expect(toast.showSuccess).toHaveBeenCalled();
  });

  it('should keep the category and show API message when delete conflicts', () => {
    service.delete.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              detail: 'Cannot delete a category that has campaigns.',
            },
          }),
      ),
    );

    create();

    component.openDelete(tech);
    component.confirmDelete();

    expect(component.deleteError()).toBe(
      'Cannot delete a category that has campaigns.',
    );
    expect(
      component.categories().some(
        (category) => category.id === 1,
      ),
    ).toBe(true);
    expect(component.deleteTarget()).not.toBeNull();
  });

  // Arabic localization

  it('should translate controls without changing category names', async () => {
    create();
    await fixture.whenStable();

    const i18n = TestBed.inject(LanguageService);

    i18n.lang.set('ar');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'التصنيفات المتاحة',
    );

    const nameInput: HTMLInputElement =
      fixture.nativeElement.querySelector('#category-name');

    expect(nameInput.placeholder).toBe('اسم التصنيف');
    expect(component.categories()).toEqual([tech, health]);

    component.startEdit(health);
    fixture.detectChanges();

    // ngModel updates the input asynchronously.
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.editName()).toBe('Health');

    const editInput: HTMLInputElement =
      fixture.nativeElement.querySelector(
        'input[aria-label="تعديل اسم التصنيف"]',
      );

    expect(editInput).not.toBeNull();
    expect(editInput.value).toBe('Health');
    expect(service.update).not.toHaveBeenCalled();

    component.cancelEdit();
    i18n.lang.set('en');
    fixture.detectChanges();

    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Available categories',
    );
    expect(nameInput.placeholder).toBe('Category name');

    expect(service.getAll).toHaveBeenCalledTimes(1);
    expect(service.create).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
    expect(service.delete).not.toHaveBeenCalled();
  });

  it('should translate delete confirmation without deleting the category', async () => {
    create();
    await fixture.whenStable();

    component.openDelete(health);
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog: HTMLDialogElement =
      fixture.nativeElement.querySelector('dialog');

    expect(dialog.open).toBe(true);

    const i18n = TestBed.inject(LanguageService);

    i18n.lang.set('ar');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.deleteMessage()).toBe(
      'هل تريد حذف التصنيف "Health"؟ لا يمكن التراجع عن هذا الإجراء.',
    );
    expect(dialog.textContent).toContain(
      'الاحتفاظ بالتصنيف',
    );
    expect(service.delete).not.toHaveBeenCalled();

    component.closeDelete();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.deleteTarget()).toBeNull();
    expect(component.categories()).toContainEqual(health);
    expect(dialog.open).toBe(false);

    i18n.lang.set('en');
    fixture.detectChanges();
    await fixture.whenStable();
  });
});