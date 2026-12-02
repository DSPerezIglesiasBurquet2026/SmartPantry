import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LocalizationPipe } from '@abp/ng.core';
import { Pipe, PipeTransform } from '@angular/core';
import { PreferencesComponent } from './preferences.component';
import { PreferenciaUsuarioService } from '../proxy/preferencias/preferencia-usuario.service';
import {
  PreferenciaUsuarioDto,
  UpdatePreferenciaUsuarioDto,
} from '../proxy/preferencias/models';

@Pipe({
  name: 'abpLocalization',
  standalone: true,
})
class MockLocalizationPipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe('PreferencesComponent', () => {
  let fixture: ComponentFixture<PreferencesComponent>;
  let component: PreferencesComponent;
  let mockPreferenciaService: {
    getMiPreferencia: ReturnType<typeof vi.fn>;
    updateMiPreferencia: ReturnType<typeof vi.fn>;
  };

  const initialPreferencia: PreferenciaUsuarioDto = {
    alergenosVigilados: ['Gluten', 'Maní'],
    ingredientesVigilados: ['aceite de palma'],
    mostrarAlertas: true,
  };

  beforeEach(async () => {
    mockPreferenciaService = {
      getMiPreferencia: vi.fn().mockReturnValue(of(initialPreferencia)),
      updateMiPreferencia: vi
        .fn()
        .mockImplementation((input: UpdatePreferenciaUsuarioDto) => of(input)),
    };

    await TestBed.configureTestingModule({
      imports: [PreferencesComponent],
      providers: [
        { provide: PreferenciaUsuarioService, useValue: mockPreferenciaService },
      ],
    })
      .overrideComponent(PreferencesComponent, {
        remove: { imports: [LocalizationPipe] },
        add: { imports: [MockLocalizationPipe] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(PreferencesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe cargar las preferencias iniciales del servicio y reflejarlas en pantalla', () => {
    expect(mockPreferenciaService.getMiPreferencia).toHaveBeenCalledTimes(1);
    expect(component.alergenosSeleccionados()).toEqual(['Gluten', 'Maní']);
    expect(component.ingredientesPersonalizados()).toEqual(['aceite de palma']);
    expect(component.form.get('mostrarAlertas')?.value).toBe(true);

    const chipsList = fixture.debugElement.query(By.css('[data-testid="custom-ingredients-list"]'));
    expect(chipsList.nativeElement.textContent).toContain('aceite de palma');
  });

  it('debe mantener presente el banner de advertencia médica (RN-1) en el DOM', () => {
    const disclaimer = fixture.debugElement.query(By.css('[data-testid="medical-disclaimer"]'));
    expect(disclaimer).not.toBeNull();
    expect(disclaimer.nativeElement.textContent).toContain('::Preferences:MedicalDisclaimer');
  });

  it('debe agregar un nuevo ingrediente personalizado y mostrarlo en la lista visual', () => {
    component.form.get('nuevoIngrediente')?.setValue('jarabe de maíz');
    fixture.detectChanges();

    const addBtn = fixture.debugElement.query(By.css('[data-testid="add-ingredient-btn"]'));
    addBtn.nativeElement.click();
    fixture.detectChanges();

    expect(component.ingredientesPersonalizados()).toContain('jarabe de maíz');
    expect(component.form.get('nuevoIngrediente')?.value).toBe('');

    const chipsList = fixture.debugElement.query(By.css('[data-testid="custom-ingredients-list"]'));
    expect(chipsList.nativeElement.textContent).toContain('jarabe de maíz');
  });

  it('debe eliminar un chip de ingrediente al hacer clic en su botón de quitar', () => {
    const removeBtn = fixture.debugElement.query(By.css('[data-testid="remove-ingredient-0"]'));
    removeBtn.nativeElement.click();
    fixture.detectChanges();

    expect(component.ingredientesPersonalizados()).toEqual([]);
  });

  it('debe invocar updateMiPreferencia con el payload correspondiente al guardar', () => {
    component.toggleAlergeno('Soja');
    component.form.get('mostrarAlertas')?.setValue(false);
    fixture.detectChanges();

    const saveBtn = fixture.debugElement.query(By.css('[data-testid="save-preferences-btn"]'));
    saveBtn.nativeElement.click();
    fixture.detectChanges();

    expect(mockPreferenciaService.updateMiPreferencia).toHaveBeenCalledWith({
      alergenosVigilados: ['Gluten', 'Maní', 'Soja'],
      ingredientesVigilados: ['aceite de palma'],
      mostrarAlertas: false,
    });

    const successAlert = fixture.debugElement.query(By.css('[data-testid="save-success"]'));
    expect(successAlert).not.toBeNull();
  });

  it('debe preservar los cambios en pantalla y mostrar error si falla el guardado', () => {
    mockPreferenciaService.updateMiPreferencia.mockReturnValueOnce(
      throwError(() => new Error('Network error'))
    );

    component.toggleAlergeno('Leche');
    component.guardarPreferencias();
    fixture.detectChanges();

    expect(component.alergenosSeleccionados()).toContain('Leche');
    const errorAlert = fixture.debugElement.query(By.css('[data-testid="save-error"]'));
    expect(errorAlert).not.toBeNull();
  });
});
