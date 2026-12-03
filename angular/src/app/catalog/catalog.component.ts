import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import { of, Subject } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap, takeUntil } from 'rxjs/operators';

import { ProductoService } from '../proxy/productos/producto.service';
import { ProductoDto, ResultadoBusquedaProductoDto } from '../proxy/productos/models';
import { EstadoBusquedaProducto } from '../proxy/productos/estado-busqueda-producto.enum';
import { ItemDespensaService } from '../proxy/despensa/item-despensa.service';
import { CreateItemDespensaDto } from '../proxy/despensa/models';

export type SearchMode = 'barcode' | 'text';
export type CatalogErrorType = 'rate_limit' | 'service_unavailable' | 'generic' | null;

function validDate(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
      ? null
      : { invalidDate: true };
  }
  return isNaN(Date.parse(String(value))) ? { invalidDate: true } : null;
}

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, NgbPagination],
  templateUrl: './catalog.component.html',
  styleUrls: ['./catalog.component.scss'],
})
export class CatalogComponent implements OnInit, OnDestroy {
  searchMode: SearchMode = 'barcode';

  // Búsqueda por código de barras (3 a 18 dígitos)
  barcodeQuery = '';
  barcodeValidationError: string | null = null;

  // Búsqueda por texto libre + paginación
  textQuery = '';
  textValidationError: string | null = null;
  page = 1;
  pageSize = 10;
  totalCount = 0;

  // Estados de interfaz
  isLoading = false;
  hasSearched = false;
  results: ResultadoBusquedaProductoDto[] = [];
  errorType: CatalogErrorType = null;
  errorMessage: string | null = null;

  // Modal de detalle de producto (RF-07 & RF-09)
  selectedProduct: ResultadoBusquedaProductoDto | null = null;
  isDetailModalOpen = false;

  // Alta en despensa desde detalle (RF-08 & RF-10)
  isAddToPantryOpen = false;
  isAddingToPantry = false;
  addToPantrySuccess = false;
  addToPantryError: string | null = null;
  pantryForm!: FormGroup;

  private textDebounce$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(
    private productoService: ProductoService,
    private itemDespensaService: ItemDespensaService,
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.buildPantryForm();

    this.textDebounce$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(query => {
        const trimmed = query.trim();
        if (trimmed.length >= 2) {
          this.page = 1;
          this.executeTextSearch();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private buildPantryForm(): void {
    this.pantryForm = this.fb.group({
      productoId: [null, [Validators.required]],
      cantidad: [1, [Validators.min(0.01)]],
      unidad: ['unidades', [Validators.maxLength(50)]],
      fechaVencimiento: [null, [validDate]],
    });
  }

  setMode(mode: SearchMode): void {
    if (this.searchMode === mode) return;
    this.searchMode = mode;
    this.barcodeValidationError = null;
    this.textValidationError = null;
    this.errorType = null;
    this.errorMessage = null;
    this.results = [];
    this.totalCount = 0;
    this.hasSearched = false;
  }

  // --- Búsqueda por Código de Barras (RF-05) ---

  isBarcodeValid(code: string): boolean {
    return /^\d{3,18}$/.test(code.trim());
  }

  searchByBarcode(): void {
    const trimmed = this.barcodeQuery.trim();
    if (!this.isBarcodeValid(trimmed)) {
      this.barcodeValidationError =
        'Ingresá un código de barras válido (solo dígitos, entre 3 y 18 caracteres).';
      return;
    }

    this.barcodeValidationError = null;
    this.isLoading = true;
    this.hasSearched = true;
    this.errorType = null;
    this.errorMessage = null;
    this.results = [];

    this.productoService
      .getBuscarPorCodigo({ barcode: trimmed }, { skipHandleError: true })
      .subscribe({
        next: (res: ResultadoBusquedaProductoDto) => {
          this.isLoading = false;
          this.handleSingleBarcodeResponse(res);
          this.cdr.detectChanges();
        },
        error: err => {
          this.isLoading = false;
          this.handleHttpError(err);
          this.cdr.detectChanges();
        },
      });
  }

  private handleSingleBarcodeResponse(res: ResultadoBusquedaProductoDto): void {
    if (res.estado === EstadoBusquedaProducto.LimiteSolicitudes) {
      this.errorType = 'rate_limit';
      this.errorMessage =
        res.mensajeError || 'Se alcanzó el límite de solicitudes a Open Food Facts (HTTP 429).';
      return;
    }

    if (res.estado === EstadoBusquedaProducto.ServicioNoDisponible) {
      this.errorType = 'service_unavailable';
      this.errorMessage =
        res.mensajeError || 'El servicio de Open Food Facts no está disponible (HTTP 503).';
      return;
    }

    if (res.estado === EstadoBusquedaProducto.NoEncontrado || res.encontrado === false) {
      this.results = [];
      this.totalCount = 0;
      return;
    }

    this.results = [res];
    this.totalCount = 1;
  }

  // --- Búsqueda por Texto Libre (RF-06) ---

  onTextQueryInput(value: string): void {
    this.textQuery = value;
    this.textValidationError = null;
    this.textDebounce$.next(value);
  }

  searchByText(resetPage = true): void {
    const trimmed = this.textQuery.trim();
    if (trimmed.length < 2) {
      this.textValidationError = 'Ingresá al menos 2 caracteres para buscar.';
      return;
    }

    if (resetPage) {
      this.page = 1;
    }

    this.textValidationError = null;
    this.executeTextSearch();
  }

  private executeTextSearch(): void {
    const trimmed = this.textQuery.trim();
    this.isLoading = true;
    this.hasSearched = true;
    this.errorType = null;
    this.errorMessage = null;

    this.productoService
      .buscarPorTexto(
        {
          texto: trimmed,
          skipCount: (this.page - 1) * this.pageSize,
          maxResultCount: this.pageSize,
        },
        { skipHandleError: true }
      )
      .subscribe({
        next: response => {
          this.isLoading = false;
          const items = response?.items || [];

          const errorItem = items.find(
            i =>
              i.estado === EstadoBusquedaProducto.LimiteSolicitudes ||
              i.estado === EstadoBusquedaProducto.ServicioNoDisponible
          );

          if (errorItem) {
            this.results = [];
            this.totalCount = 0;
            if (errorItem.estado === EstadoBusquedaProducto.LimiteSolicitudes) {
              this.errorType = 'rate_limit';
              this.errorMessage =
                errorItem.mensajeError ||
                'Límite de solicitudes excedido (HTTP 429). Intentá nuevamente en unos segundos.';
            } else {
              this.errorType = 'service_unavailable';
              this.errorMessage =
                errorItem.mensajeError ||
                'El catálogo externo no está disponible en este momento (HTTP 503).';
            }
            this.cdr.detectChanges();
            return;
          }

          this.results = items.filter(
            i => i.estado !== EstadoBusquedaProducto.NoEncontrado && i.encontrado !== false
          );
          this.totalCount = response?.totalCount ?? this.results.length;
          this.cdr.detectChanges();
        },
        error: err => {
          this.isLoading = false;
          this.results = [];
          this.totalCount = 0;
          this.handleHttpError(err);
          this.cdr.detectChanges();
        },
      });
  }

  onPageChange(newPage: number): void {
    this.page = newPage;
    this.executeTextSearch();
  }

  retry(): void {
    if (this.searchMode === 'barcode') {
      this.searchByBarcode();
    } else {
      this.searchByText(false);
    }
  }

  private handleHttpError(err: any): void {
    const status = err?.status;
    if (status === 429) {
      this.errorType = 'rate_limit';
      this.errorMessage =
        'Límite de solicitudes excedido (HTTP 429). Por favor esperá unos segundos y reintentá.';
    } else if (status === 503) {
      this.errorType = 'service_unavailable';
      this.errorMessage =
        'El servicio de catálogo externo no está disponible (HTTP 503).';
    } else {
      this.errorType = 'generic';
      this.errorMessage =
        'Ocurrió un error al consultar el catálogo externo. Intentá nuevamente.';
    }
  }

  // --- Modal de Detalle Completo (RF-07 & RF-09) ---

  openDetail(product: ResultadoBusquedaProductoDto): void {
    this.selectedProduct = product;
    this.isDetailModalOpen = true;
    this.isAddToPantryOpen = false;
    this.addToPantrySuccess = false;
    this.addToPantryError = null;
  }

  closeDetail(): void {
    this.isDetailModalOpen = false;
    this.selectedProduct = null;
    this.isAddToPantryOpen = false;
    this.addToPantrySuccess = false;
    this.addToPantryError = null;
  }

  hasValue(value?: string | null): boolean {
    return !!value && value.trim().length > 0;
  }

  hasItems(list?: string[] | null): boolean {
    return Array.isArray(list) && list.length > 0;
  }

  getNutriScoreClass(score?: string | null): string {
    switch ((score || '').trim().toUpperCase()) {
      case 'A':
        return 'nutriscore-a';
      case 'B':
        return 'nutriscore-b';
      case 'C':
        return 'nutriscore-c';
      case 'D':
        return 'nutriscore-d';
      case 'E':
        return 'nutriscore-e';
      default:
        return 'nutriscore-unknown';
    }
  }

  getNovaClass(nova?: string | null): string {
    switch (String(nova || '').trim()) {
      case '1':
        return 'nova-1';
      case '2':
        return 'nova-2';
      case '3':
        return 'nova-3';
      case '4':
        return 'nova-4';
      default:
        return 'nova-unknown';
    }
  }

  // --- Agregar a mi despensa desde detalle (RF-08 & RF-10) ---

  startAddToPantry(): void {
    if (!this.selectedProduct) return;

    this.addToPantryError = null;
    this.addToPantrySuccess = false;
    this.isAddingToPantry = true;

    const barcode = (this.selectedProduct.barcode || '').trim();
    const nombre = this.hasValue(this.selectedProduct.nombre)
      ? this.selectedProduct.nombre!.trim()
      : 'Producto sin nombre';
    const marca = this.hasValue(this.selectedProduct.marca)
      ? this.selectedProduct.marca!.trim()
      : 'No especificado';

    this.productoService
      .getList({ maxResultCount: 1000, skipCount: 0 }, { skipHandleError: true })
      .pipe(
        switchMap(res => {
          const existing = (res?.items || []).find(
            p => (p.codigoBarras || '').trim() === barcode && barcode.length > 0
          );
          if (existing?.id) {
            return of(existing);
          }
          return this.productoService.create(
            {
              codigoBarras: barcode || '0000000000000',
              nombre,
              marca,
            },
            { skipHandleError: true }
          );
        }),
        catchError(err => {
          this.isAddingToPantry = false;
          this.addToPantryError =
            'No se pudo preparar el producto para agregarlo a tu despensa.';
          this.cdr.detectChanges();
          throw err;
        })
      )
      .subscribe({
        next: (producto: ProductoDto) => {
          this.isAddingToPantry = false;
          this.pantryForm.reset({
            productoId: producto.id,
            cantidad: 1,
            unidad: 'unidades',
            fechaVencimiento: null,
          });
          this.isAddToPantryOpen = true;
          this.cdr.detectChanges();
        },
        error: () => {
          this.isAddingToPantry = false;
          this.cdr.detectChanges();
        },
      });
  }

  cancelAddToPantry(): void {
    this.isAddToPantryOpen = false;
    this.addToPantryError = null;
  }

  confirmAddToPantry(): void {
    if (this.pantryForm.invalid) {
      this.pantryForm.markAllAsTouched();
      return;
    }

    this.isAddingToPantry = true;
    this.addToPantryError = null;

    const raw = this.pantryForm.value;
    const payload: CreateItemDespensaDto = {
      productoId: raw.productoId,
      cantidad: raw.cantidad !== null && raw.cantidad !== '' ? Number(raw.cantidad) : undefined,
      unidad: raw.unidad?.trim() ? raw.unidad.trim() : null,
      fechaVencimiento: raw.fechaVencimiento || null,
    };

    this.itemDespensaService.create(payload, { skipHandleError: true }).subscribe({
      next: () => {
        this.isAddingToPantry = false;
        this.isAddToPantryOpen = false;
        this.addToPantrySuccess = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isAddingToPantry = false;
        this.addToPantryError = 'Error al guardar el producto en tu despensa.';
        this.cdr.detectChanges();
      },
    });
  }
}
