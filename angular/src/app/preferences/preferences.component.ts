import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LocalizationPipe } from '@abp/ng.core';
import { finalize } from 'rxjs';
import { PreferenciaUsuarioService } from '../proxy/preferencias/preferencia-usuario.service';
import { UpdatePreferenciaUsuarioDto } from '../proxy/preferencias/models';

export const ALERGENOS_COMUNES: string[] = [
  'Gluten',
  'Soja',
  'Maní',
  'Leche',
  'Huevos',
  'Pescado',
  'Crustáceos',
  'Mostaza',
  'Sésamo',
  'Leche de mi palo'
];

@Component({
  selector: 'app-preferences',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LocalizationPipe],
  templateUrl: './preferences.component.html',
  styleUrls: ['./preferences.component.scss'],
})
export class PreferencesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly preferenciaService = inject(PreferenciaUsuarioService);

  readonly alergenosComunes = ALERGENOS_COMUNES;
  readonly maxItems = 50;
  readonly maxItemLength = 100;

  form: FormGroup = this.fb.group({
    mostrarAlertas: [true],
    nuevoIngrediente: [''],
  });

  alergenosSeleccionados = signal<string[]>([]);
  ingredientesPersonalizados = signal<string[]>([]);

  loading = signal(false);
  saving = signal(false);
  loadError = signal(false);
  saveSuccess = signal(false);
  saveError = signal(false);

  ngOnInit(): void {
    this.cargarPreferencias();
  }

  cargarPreferencias(): void {
    this.loading.set(true);
    this.loadError.set(false);

    this.preferenciaService
      .getMiPreferencia()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: data => {
          this.alergenosSeleccionados.set([...(data?.alergenosVigilados ?? [])]);
          this.ingredientesPersonalizados.set([...(data?.ingredientesVigilados ?? [])]);
          this.form.patchValue({
            mostrarAlertas: data?.mostrarAlertas ?? true,
          });
        },
        error: () => {
          this.loadError.set(true);
        },
      });
  }

  isAlergenoSeleccionado(alergeno: string): boolean {
    return this.alergenosSeleccionados().some(
      item => item.toLowerCase() === alergeno.toLowerCase()
    );
  }

  toggleAlergeno(alergeno: string): void {
    this.saveSuccess.set(false);
    this.saveError.set(false);

    this.alergenosSeleccionados.update(actuales => {
      const index = actuales.findIndex(
        item => item.toLowerCase() === alergeno.toLowerCase()
      );

      if (index >= 0) {
        return actuales.filter((_, i) => i !== index);
      }
      if (actuales.length < this.maxItems) {
        return [...actuales, alergeno];
      }
      return actuales;
    });
  }

  agregarIngrediente(): void {
    this.saveSuccess.set(false);
    this.saveError.set(false);

    const control = this.form.get('nuevoIngrediente');
    const valor = (control?.value ?? '').trim();

    if (!valor || valor.length > this.maxItemLength) {
      return;
    }

    const actuales = this.ingredientesPersonalizados();
    if (actuales.length >= this.maxItems) {
      return;
    }

    const yaExiste = actuales.some(
      item => item.toLowerCase() === valor.toLowerCase()
    );

    if (!yaExiste) {
      this.ingredientesPersonalizados.set([...actuales, valor]);
    }

    control?.setValue('');
  }

  eliminarIngrediente(index: number): void {
    this.saveSuccess.set(false);
    this.saveError.set(false);
    this.ingredientesPersonalizados.update(actuales =>
      actuales.filter((_, i) => i !== index)
    );
  }

  guardarPreferencias(): void {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    this.saveSuccess.set(false);
    this.saveError.set(false);

    const payload: UpdatePreferenciaUsuarioDto = {
      alergenosVigilados: [...this.alergenosSeleccionados()],
      ingredientesVigilados: [...this.ingredientesPersonalizados()],
      mostrarAlertas: Boolean(this.form.get('mostrarAlertas')?.value),
    };

    this.preferenciaService
      .updateMiPreferencia(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: data => {
          this.alergenosSeleccionados.set([
            ...(data?.alergenosVigilados ?? payload.alergenosVigilados ?? []),
          ]);
          this.ingredientesPersonalizados.set([
            ...(data?.ingredientesVigilados ?? payload.ingredientesVigilados ?? []),
          ]);
          this.form.patchValue({
            mostrarAlertas: data?.mostrarAlertas ?? payload.mostrarAlertas,
          });
          this.saveSuccess.set(true);
        },
        error: () => {
          this.saveError.set(true);
        },
      });
  }
}
