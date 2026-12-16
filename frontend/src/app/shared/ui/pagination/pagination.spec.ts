
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { PaginationComponent } from './pagination';

describe('PaginationComponent', () => {
  it('disables Previous on the first page and Next on the last page', async () => {
    await TestBed.configureTestingModule({
      imports: [PaginationComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaginationComponent);

    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('totalPages', 3);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;

    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(false);

    fixture.componentRef.setInput('page', 3);
    fixture.detectChanges();

    expect(buttons[0].disabled).toBe(false);
    expect(buttons[1].disabled).toBe(true);
  });

  it('emits the requested page when an enabled button is clicked', async () => {
    await TestBed.configureTestingModule({
      imports: [PaginationComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaginationComponent);

    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('totalPages', 4);
    fixture.detectChanges();

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;

    buttons[0].click();

    expect(onPageChange).toHaveBeenLastCalledWith(1);

    buttons[1].click();

    expect(onPageChange).toHaveBeenLastCalledWith(3);
  });

  it('keeps both controls disabled when there are no pages', async () => {
    await TestBed.configureTestingModule({
      imports: [PaginationComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaginationComponent);

    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('totalPages', 0);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;

    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(true);
  });

  it('disables both controls when the parent disables pagination', async () => {
    await TestBed.configureTestingModule({
      imports: [PaginationComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaginationComponent);

    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('totalPages', 4);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;

    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(true);

    buttons[0].click();
    buttons[1].click();

    expect(onPageChange).not.toHaveBeenCalled();
  });

  it('restores pagination controls when the parent enables pagination again', async () => {
    await TestBed.configureTestingModule({
      imports: [PaginationComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaginationComponent);

    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('totalPages', 4);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;

    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(true);

    fixture.componentRef.setInput('disabled', false);
    fixture.detectChanges();

    expect(buttons[0].disabled).toBe(false);
    expect(buttons[1].disabled).toBe(false);

    buttons[0].click();

    expect(onPageChange).toHaveBeenLastCalledWith(1);

    buttons[1].click();

    expect(onPageChange).toHaveBeenLastCalledWith(3);
    expect(onPageChange).toHaveBeenCalledTimes(2);
  });
});
