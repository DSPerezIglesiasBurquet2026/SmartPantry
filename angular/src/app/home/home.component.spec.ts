import { describe, it, expect, beforeEach } from 'vitest';
import { Pipe, PipeTransform } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { AuthService, ConfigStateService } from '@abp/ng.core';

import { HomeComponent } from './home.component';

@Pipe({ name: 'abpLocalization', standalone: true })
class MockAbpLocalizationPipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  const mockAuthService = {
    isAuthenticated: false,
    navigateToLogin: () => { },
  };

  const mockConfigStateService = {
    getOne: (key: string) => (key === 'currentUser' ? { userName: 'estudiante' } : null),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
        { provide: ConfigStateService, useValue: mockConfigStateService },
      ],
    })
      .overrideComponent(HomeComponent, {
        set: {
          imports: [RouterLink, MockAbpLocalizationPipe],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('debe renderizar el banner ético y de atribución a Open Food Facts y descargo médico', () => {
    const el: HTMLElement = fixture.nativeElement;
    const banner = el.querySelector('.ethical-banner');

    expect(banner).toBeTruthy();
    expect(banner?.textContent).toContain('::Home:EthicalTitle');
    expect(banner?.textContent).toContain('::Home:EthicalDisclaimer');
  });

  it('debe tener los enlaces de navegación hacia /pantry, /catalog y /preferences', () => {
    const el: HTMLElement = fixture.nativeElement;

    const pantryLink = el.querySelector('#link-pantry') as HTMLAnchorElement | null;
    const catalogLink = el.querySelector('#link-catalog') as HTMLAnchorElement | null;
    const preferencesLink = el.querySelector('#link-preferences') as HTMLAnchorElement | null;

    expect(pantryLink?.getAttribute('href')).toBe('/pantry');
    expect(catalogLink?.getAttribute('href')).toBe('/catalog');
    expect(preferencesLink?.getAttribute('href')).toBe('/preferences');
  });
});
