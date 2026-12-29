import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { StateMessageComponent } from './state-message';

describe('StateMessageComponent', () => {
  it('renders the loading variant with a status role', async () => {
    await TestBed.configureTestingModule({ imports: [StateMessageComponent] }).compileComponents();

    const fixture = TestBed.createComponent(StateMessageComponent);
    fixture.componentRef.setInput('variant', 'loading');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Loading');
  });

  it('renders the empty variant', async () => {
    await TestBed.configureTestingModule({ imports: [StateMessageComponent] }).compileComponents();

    const fixture = TestBed.createComponent(StateMessageComponent);
    fixture.componentRef.setInput('variant', 'empty');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Nothing here yet');
  });

  it('emits retry only when the optional retry action is shown and clicked', async () => {
    await TestBed.configureTestingModule({ imports: [StateMessageComponent] }).compileComponents();

    const fixture = TestBed.createComponent(StateMessageComponent);
    fixture.componentRef.setInput('variant', 'error');
    fixture.componentRef.setInput('showRetry', true);
    fixture.detectChanges();

    const onRetry = vi.fn();
    fixture.componentInstance.retry.subscribe(onRetry);
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
