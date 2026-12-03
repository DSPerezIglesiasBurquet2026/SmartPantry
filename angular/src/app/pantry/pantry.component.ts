import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { CoreModule, ListService, PagedResultDto } from '@abp/ng.core';
import { ConfirmationService, Confirmation } from '@abp/ng.theme.shared';
import { NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import { Subscription } from 'rxjs';

import { ItemDespensaService } from '../proxy/despensa/item-despensa.service';
import { CreateItemDespensaDto, ItemDespensaDto, UpdateItemDespensaDto } from '../proxy/despensa/models';
import { ProductoService } from '../proxy/productos/producto.service';
import { ProductoDto } from '../proxy/productos/models';

export type PantryFilterType = 'all' | 'expiringOrExpired' | 'unconsumed';
export type ExpirationStatus = 'none' | 'expired' | 'expiringSoon' | 'valid';

export interface ExpirationBadgeInfo {
  status: ExpirationStatus;
  badgeClass: string;
  iconClass: string;
  labelKey: string;
}

// Validador de fecha: el campo puede estar vacío, pero si tiene valor debe ser una fecha real y parseable.
function validDate(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (!value) {
    return null;
  }

  const strValue = String(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(strValue);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    const isReal =
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day;
    return isReal ? null : { invalidDate: true };
  }

  return isNaN(Date.parse(strValue)) ? { invalidDate: true } : null;
}

@Component({
  selector: 'app-pantry',
  standalone: true,
  imports: [CommonModule, CoreModule, ReactiveFormsModule, NgbPagination],
  providers: [ListService],
  templateUrl: './pantry.component.html',
  styleUrls: ['./pantry.component.scss']
})
export class PantryComponent implements OnInit, OnDestroy {
  readonly maxNoteLength = 500;

  // Estado del listado y filtro rápido
  items: ItemDespensaDto[] = [];
  activeFilter: PantryFilterType = 'all';
  totalCount = 0;
  isLoading = true;
  hasError = false;

  // Catálogo de productos disponibles para el selector de alta
  productos: ProductoDto[] = [];

  // Estado del alta (RF-10)
  isCreateModalOpen = false;
  isSubmitting = false;
  createForm!: FormGroup;
  createErrorMessage = false;

  // Estado de la edición completa
  isModalOpen = false;
  isSaving = false;
  form!: FormGroup;
  selectedItemId?: string | null = null;

  // Estado del modal rápido de notas (RF-14)
  isQuickNoteModalOpen = false;
  isSavingQuickNote = false;
  quickNoteForm!: FormGroup;
  quickNoteItem: ItemDespensaDto | null = null;

  // Mensajes de confirmación tras guardar (se ocultan solos a los 3 segundos)
  createSuccessMessage = false;
  updateSuccessMessage = false;
  private successTimeout?: ReturnType<typeof setTimeout>;
  private createSuccessTimeout?: ReturnType<typeof setTimeout>;

  private listSubscription?: Subscription;

  constructor(
    public readonly list: ListService,
    private itemDespensaService: ItemDespensaService,
    private productoService: ProductoService,
    private fb: FormBuilder,
    private confirmation: ConfirmationService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.buildForm();
    this.buildCreateForm();
    this.buildQuickNoteForm();
    this.loadProductos();
    this.loadItems();
  }

  ngOnDestroy(): void {
    this.listSubscription?.unsubscribe();
    clearTimeout(this.successTimeout);
    clearTimeout(this.createSuccessTimeout);
  }

  // Lista filtrada según el filtro rápido seleccionado
  get filteredItems(): ItemDespensaDto[] {
    if (this.activeFilter === 'unconsumed') {
      return this.items.filter((item) => !item.consumido);
    }

    if (this.activeFilter === 'expiringOrExpired') {
      return this.items.filter((item) => {
        if (item.consumido) {
          return false;
        }
        const status = this.getExpirationInfo(item).status;
        return status === 'expired' || status === 'expiringSoon';
      });
    }

    return this.items;
  }

  setFilter(filter: PantryFilterType): void {
    this.activeFilter = filter;
  }

  // Formulario reactivo para alta de ítem (RF-10)
  buildCreateForm(): void {
    this.createForm = this.fb.group({
      productoId: [null, [Validators.required]],
      cantidad: [null, [Validators.min(0)]],
      unidad: [null, [Validators.maxLength(50)]],
      fechaVencimiento: [null, [validDate]],
      nota: [null, [Validators.maxLength(this.maxNoteLength)]]
    });
  }

  // Formulario reactivo para edición de ítem
  buildForm(): void {
    this.form = this.fb.group({
      cantidad: [null, [Validators.min(0)]],
      unidad: [null, [Validators.maxLength(50)]],
      fechaVencimiento: [null, [validDate]],
      nota: [null, [Validators.maxLength(this.maxNoteLength)]]
    });
  }

  // Formulario reactivo para modal rápido de nota (RF-14)
  buildQuickNoteForm(): void {
    this.quickNoteForm = this.fb.group({
      nota: [null, [Validators.maxLength(this.maxNoteLength)]]
    });
  }

  getRemainingNoteChars(formGroup: FormGroup): number {
    const value: string = formGroup.get('nota')?.value ?? '';
    return this.maxNoteLength - value.length;
  }

  // Clasificación de estado de vencimiento en UTC (RF-13, HU-04, RF-09)
  getExpirationInfo(item: ItemDespensaDto): ExpirationBadgeInfo {
    if (!item.fechaVencimiento) {
      return {
        status: 'none',
        badgeClass: '',
        iconClass: '',
        labelKey: '::Pantry:NoData'
      };
    }

    const expUtc = this.parseDateToUtcMidnight(item.fechaVencimiento);
    if (expUtc === null) {
      return {
        status: 'none',
        badgeClass: '',
        iconClass: '',
        labelKey: '::Pantry:NoData'
      };
    }

    const now = new Date();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const msPerDay = 24 * 60 * 60 * 1000;
    const diffDays = Math.floor((expUtc - todayUtc) / msPerDay);

    const attenuatedClass = item.consumido ? ' opacity-50' : '';

    if (diffDays < 0) {
      return {
        status: 'expired',
        badgeClass: `badge bg-danger${attenuatedClass}`,
        iconClass: 'fa fa-exclamation-circle',
        labelKey: '::Pantry:StatusExpired'
      };
    }

    if (diffDays <= 3) {
      return {
        status: 'expiringSoon',
        badgeClass: `badge bg-warning text-dark${attenuatedClass}`,
        iconClass: 'fa fa-clock',
        labelKey: '::Pantry:StatusExpiringSoon'
      };
    }

    return {
      status: 'valid',
      badgeClass: `badge bg-success-subtle text-success border border-success-subtle${attenuatedClass}`,
      iconClass: 'fa fa-check-circle',
      labelKey: '::Pantry:StatusValid'
    };
  }

  private parseDateToUtcMidnight(value: string): number | null {
    const datePart = String(value).substring(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
    if (match) {
      return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) {
      return null;
    }
    return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
  }

  loadProductos(): void {
    this.productoService
      .getList({ maxResultCount: 1000, skipCount: 0 }, { skipHandleError: true })
      .subscribe({
        next: (response: PagedResultDto<ProductoDto>) => {
          this.productos = response?.items || [];
          this.cdr.detectChanges();
        },
        error: () => {
          this.productos = [];
        }
      });
  }

  loadItems(): void {
    this.isLoading = true;
    this.hasError = false;

    this.listSubscription?.unsubscribe();

    const streamCreator = (query: any) =>
      this.itemDespensaService.getList(query, { skipHandleError: true });

    this.listSubscription = this.list.hookToQuery(streamCreator).subscribe({
      next: (response: PagedResultDto<ItemDespensaDto>) => {
        this.items = response?.items || [];
        this.totalCount = response?.totalCount ?? 0;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.hasError = true;
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });

    this.list.get();
  }

  retry(): void {
    this.loadItems();
  }

  onPageChange(page: number): void {
    this.list.page = page - 1;
  }

  // --- Alta de ítem en despensa (RF-10) ---

  openCreateModal(): void {
    this.isModalOpen = false;
    this.isQuickNoteModalOpen = false;
    this.createErrorMessage = false;
    this.createForm.reset({
      productoId: null,
      cantidad: null,
      unidad: null,
      fechaVencimiento: null,
      nota: null
    });
    this.isCreateModalOpen = true;
  }

  cancelCreate(): void {
    this.isCreateModalOpen = false;
    this.createErrorMessage = false;
    this.createForm.reset();
  }

  saveNewItem(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    if (this.isSubmitting) {
      return;
    }

    this.isSubmitting = true;
    this.createErrorMessage = false;

    const raw = this.createForm.value;
    const payload: CreateItemDespensaDto = {
      productoId: raw.productoId,
      cantidad: raw.cantidad !== null && raw.cantidad !== '' ? Number(raw.cantidad) : undefined,
      unidad: raw.unidad?.trim() ? raw.unidad.trim() : undefined,
      fechaVencimiento: raw.fechaVencimiento ? raw.fechaVencimiento : undefined
    };

    if (raw.nota?.trim()) {
      payload.nota = raw.nota.trim();
    }

    this.itemDespensaService.create(payload, { skipHandleError: true }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.isCreateModalOpen = false;
        this.createForm.reset();
        this.showCreateSuccess();
        this.list.get();
        this.cdr.detectChanges();
      },
      error: () => {
        this.isSubmitting = false;
        this.createErrorMessage = true;
        this.cdr.detectChanges();
      }
    });
  }

  private showCreateSuccess(): void {
    clearTimeout(this.createSuccessTimeout);
    this.createSuccessMessage = true;
    this.createSuccessTimeout = setTimeout(() => {
      this.createSuccessMessage = false;
      this.cdr.detectChanges();
    }, 3000);
  }

  // --- Edición completa, modal rápido de nota, consumo y eliminación ---

  edit(item: ItemDespensaDto): void {
    this.isCreateModalOpen = false;
    this.isQuickNoteModalOpen = false;
    this.selectedItemId = item.id;

    this.form.reset({
      cantidad: item.cantidad ?? null,
      unidad: item.unidad ?? null,
      fechaVencimiento: this.toDateInputValue(item.fechaVencimiento),
      nota: item.nota ?? null
    });

    this.isModalOpen = true;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.isSaving || !this.selectedItemId) {
      return;
    }

    this.isSaving = true;

    const raw = this.form.value;
    const payload: UpdateItemDespensaDto = {
      cantidad: raw.cantidad !== null && raw.cantidad !== '' ? Number(raw.cantidad) : undefined,
      unidad: raw.unidad?.trim() ? raw.unidad.trim() : undefined,
      fechaVencimiento: raw.fechaVencimiento ? raw.fechaVencimiento : undefined,
      nota: raw.nota?.trim() ? raw.nota.trim() : undefined
    };

    this.itemDespensaService.update(this.selectedItemId, payload).subscribe({
      next: () => {
        this.isModalOpen = false;
        this.isSaving = false;
        this.showUpdateSuccess();
        this.list.get();
      },
      error: () => {
        this.isSaving = false;
      }
    });
  }

  cancelEdit(): void {
    this.isModalOpen = false;
  }

  openQuickNoteModal(item: ItemDespensaDto): void {
    if (item.consumido) {
      return;
    }
    this.isCreateModalOpen = false;
    this.isModalOpen = false;
    this.quickNoteItem = item;
    this.quickNoteForm.reset({
      nota: item.nota ?? null
    });
    this.isQuickNoteModalOpen = true;
  }

  saveQuickNote(): void {
    if (this.quickNoteForm.invalid) {
      this.quickNoteForm.markAllAsTouched();
      return;
    }
    if (this.isSavingQuickNote || !this.quickNoteItem?.id) {
      return;
    }

    this.isSavingQuickNote = true;
    const rawNote: string | null = this.quickNoteForm.value.nota;

    const payload: UpdateItemDespensaDto = {
      cantidad: this.quickNoteItem.cantidad ?? undefined,
      unidad: this.quickNoteItem.unidad ?? undefined,
      fechaVencimiento: this.toDateInputValue(this.quickNoteItem.fechaVencimiento),
      nota: rawNote?.trim() ? rawNote.trim() : undefined
    };

    this.itemDespensaService.update(this.quickNoteItem.id, payload).subscribe({
      next: () => {
        this.isQuickNoteModalOpen = false;
        this.isSavingQuickNote = false;
        this.quickNoteItem = null;
        this.showUpdateSuccess();
        this.list.get();
      },
      error: () => {
        this.isSavingQuickNote = false;
      }
    });
  }

  cancelQuickNote(): void {
    this.isQuickNoteModalOpen = false;
    this.quickNoteItem = null;
  }

  consume(id?: string): void {
    if (!id) return;
    this.itemDespensaService.marcarComoConsumido(id).subscribe(() => {
      this.list.get();
    });
  }

  delete(id?: string): void {
    if (!id) return;

    this.confirmation
      .warn('::Pantry:DeleteConfirmationMessage', '::Pantry:DeleteConfirmationTitle')
      .subscribe((status) => {
        if (status === Confirmation.Status.confirm) {
          this.itemDespensaService.delete(id).subscribe(() => this.list.get());
        }
      });
  }

  private showUpdateSuccess(): void {
    clearTimeout(this.successTimeout);
    this.updateSuccessMessage = true;
    this.successTimeout = setTimeout(() => {
      this.updateSuccessMessage = false;
      this.cdr.detectChanges();
    }, 3000);
  }

  private toDateInputValue(value?: string | null): string | undefined {
    return value ? String(value).substring(0, 10) : undefined;
  }
}
