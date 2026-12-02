import { Component, OnInit, inject } from '@angular/core';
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

  alergenosSeleccionados: string[] = [];
  ingredientesPersonalizados: string[] = [];

  loading = false;
  saving = false;
  loadError = false;
  saveSuccess = false;
  saveError = false;

  ngOnInit(): void {
    this.cargarPreferencias();
  }

  cargarPreferencias(): void {
    this.loading = true;
    this.loadError = false;

    this.preferenciaService
      .getMiPreferencia()
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: data => {
          this.alergenosSeleccionados = [...(data.alergenosVigilados ?? [])];
          this.ingredientesPersonalizados = [...(data.ingredientesVigilados ?? [])];
          this.form.patchValue({
            mostrarAlertas: data.mostrarAlertas ?? true,
          });
        },
        error: () => {
          this.loadError = true;
        },
      });
  }

  isAlergenoSeleccionado(alergeno: string): boolean {
    return this.alergenosSeleccionados.some(
      item => item.toLowerCase() === alergeno.toLowerCase()
    );
  }

  toggleAlergeno(alergeno: string): void {
    this.saveSuccess = false;
    this.saveError = false;

    const index = this.alergenosSeleccionados.findIndex(
      item => item.toLowerCase() === alergeno.toLowerCase()
    );

    if (index >= 0) {
      this.alergenosSeleccionados.splice(index, 1);
    } else if (this.alergenosSeleccionados.length < this.maxItems) {
      this.alergenosSeleccionados.push(alergeno);
    }
  }

  agregarIngrediente(): void {
    this.saveSuccess = false;
    this.saveError = false;

    const control = this.form.get('nuevoIngrediente');
    const valor = (control?.value ?? '').trim();

    if (!valor || valor.length > this.maxItemLength) {
      return;
    }

    if (this.ingredientesPersonalizados.length >= this.maxItems) {
      return;
    }

    const yaExiste = this.ingredientesPersonalizados.some(
      item => item.toLowerCase() === valor.toLowerCase()
    );

    if (!yaExiste) {
      this.ingredientesPersonalizados.push(valor);
    }

    control?.setValue('');
  }

  eliminarIngrediente(index: number): void {
    this.saveSuccess = false;
    this.saveError = false;
    this.ingredientesPersonalizados.splice(index, 1);
  }

  guardarPreferencias(): void {
    if (this.saving) {
      return;
    }

    this.saving = true;
    this.saveSuccess = false;
    this.saveError = false;

    const payload: UpdatePreferenciaUsuarioDto = {
      alergenosVigilados: [...this.alergenosSeleccionados],
      ingredientesVigilados: [...this.ingredientesPersonalizados],
      mostrarAlertas: Boolean(this.form.get('mostrarAlertas')?.value),
    };

    this.preferenciaService
      .updateMiPreferencia(payload)
      .pipe(finalize(() => (this.saving = false)))
      .subscribe({
        next: data => {
          this.alergenosSeleccionados = [...(data.alergenosVigilados ?? payload.alergenosVigilados)];
          this.ingredientesPersonalizados = [
            ...(data.ingredientesVigilados ?? payload.ingredientesVigilados),
          ];
          this.form.patchValue({
            mostrarAlertas: data.mostrarAlertas ?? payload.mostrarAlertas,
          });
          this.saveSuccess = true;
        },
        error: () => {
          this.saveError = true;
        },
      });
  }
}
