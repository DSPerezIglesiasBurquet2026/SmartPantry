import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { CatalogComponent } from './catalog.component';
import { ProductoService } from '../proxy/productos/producto.service';
import { ItemDespensaService } from '../proxy/despensa/item-despensa.service';
import { EstadoBusquedaProducto } from '../proxy/productos/estado-busqueda-producto.enum';
import { ResultadoBusquedaProductoDto } from '../proxy/productos/models';

describe('CatalogComponent', () => {
  let component: CatalogComponent;
  let fixture: ComponentFixture<CatalogComponent>;

  let productoServiceMock: {
    getBuscarPorCodigo: ReturnType<typeof vi.fn>;
    buscarPorTexto: ReturnType<typeof vi.fn>;
    getList: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };

  let itemDespensaServiceMock: {
    create: ReturnType<typeof vi.fn>;
  };

  const sampleProduct: ResultadoBusquedaProductoDto = {
    barcode: '7790895000997',
    nombre: 'Coca-Cola Sabor Original',
    marca: 'Coca-Cola',
    imagenUrl: 'https://example.com/coca.jpg',
    categorias: ['Bebidas', 'Gaseosas'],
    ingredientes: ['Agua carbonatada', 'Azúcar'],
    alergenos: ['Ninguno'],
    nutriScore: 'E',
    novaGroup: '4',
    estado: EstadoBusquedaProducto.Encontrado,
    encontrado: true,
  };

  beforeEach(async () => {
    productoServiceMock = {
      getBuscarPorCodigo: vi.fn(),
      buscarPorTexto: vi.fn(),
      getList: vi.fn().mockReturnValue(of({ items: [], totalCount: 0 })),
      create: vi.fn().mockReturnValue(
        of({
          id: 'prod-1',
          codigoBarras: '7790895000997',
          nombre: 'Coca-Cola Sabor Original',
          marca: 'Coca-Cola',
        })
      ),
    };

    itemDespensaServiceMock = {
      create: vi.fn().mockReturnValue(of({ id: 'item-1' })),
    };

    await TestBed.configureTestingModule({
      imports: [CatalogComponent],
      providers: [
        { provide: ProductoService, useValue: productoServiceMock },
        { provide: ItemDespensaService, useValue: itemDespensaServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CatalogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('no debe disparar petición si el código de barras es inválido', () => {
    component.barcodeQuery = '12'; // Menos de 3 dígitos
    component.searchByBarcode();
    fixture.detectChanges();

    expect(productoServiceMock.getBuscarPorCodigo).not.toHaveBeenCalled();
    expect(component.barcodeValidationError).toBeTruthy();

    component.barcodeQuery = 'abc1234'; // Contiene letras
    component.searchByBarcode();
    fixture.detectChanges();

    expect(productoServiceMock.getBuscarPorCodigo).not.toHaveBeenCalled();
  });

  it('debe mostrar la card con el producto cuando la búsqueda por código es exitosa', () => {
    productoServiceMock.getBuscarPorCodigo.mockReturnValue(of(sampleProduct));

    component.barcodeQuery = '7790895000997';
    component.searchByBarcode();
    fixture.detectChanges();

    expect(productoServiceMock.getBuscarPorCodigo).toHaveBeenCalledWith(
      { barcode: '7790895000997' },
      { skipHandleError: true }
    );

    const cards = fixture.nativeElement.querySelectorAll('[data-testid="product-card"]');
    expect(cards.length).toBe(1);
    expect(cards[0].textContent).toContain('Coca-Cola Sabor Original');
    expect(cards[0].textContent).toContain('Coca-Cola');
    expect(cards[0].textContent).toContain('Nutri-Score: E');
    expect(cards[0].textContent).toContain('NOVA: 4');
  });

  it('debe mostrar la alerta de error correspondiente ante HTTP 429 o 503', () => {
    productoServiceMock.getBuscarPorCodigo.mockReturnValue(
      throwError(() => ({ status: 429 }))
    );

    component.barcodeQuery = '7790895000997';
    component.searchByBarcode();
    fixture.detectChanges();

    const alertEl = fixture.nativeElement.querySelector('[data-testid="error-alert"]');
    expect(alertEl).toBeTruthy();
    expect(alertEl.textContent).toContain('429');
    expect(fixture.nativeElement.querySelector('[data-testid="retry-button"]')).toBeTruthy();
  });

  it('debe mostrar "No especificado" cuando las propiedades del detalle son nulas o vacías (RF-09)', () => {
    const incompleteProduct: ResultadoBusquedaProductoDto = {
      barcode: '12345678',
      nombre: null,
      marca: null,
      imagenUrl: null,
      categorias: [],
      ingredientes: [],
      alergenos: [],
      nutriScore: null,
      novaGroup: null,
      estado: EstadoBusquedaProducto.Encontrado,
      encontrado: true,
    };

    component.openDetail(incompleteProduct);
    fixture.detectChanges();

    const modalEl = fixture.nativeElement.querySelector('[data-testid="detail-modal"]');
    expect(modalEl).toBeTruthy();
    expect(modalEl.textContent).toContain('No especificado');
    expect(modalEl.textContent).toContain(
      'Esta información es provista por Open Food Facts y no constituye consejo médico.'
    );
  });

  it('debe abrir y cerrar correctamente el modal de detalle', () => {
    expect(fixture.nativeElement.querySelector('[data-testid="detail-modal"]')).toBeNull();

    component.openDetail(sampleProduct);
    fixture.detectChanges();

    expect(component.isDetailModalOpen).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-testid="detail-modal"]')).toBeTruthy();

    const closeBtn: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[data-testid="close-detail-button"]'
    );
    closeBtn.click();
    fixture.detectChanges();

    expect(component.isDetailModalOpen).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-testid="detail-modal"]')).toBeNull();
  });

  it('debe permitir buscar por texto libre y mostrar resultados', () => {
    productoServiceMock.buscarPorTexto.mockReturnValue(
      of({ items: [sampleProduct], totalCount: 1 })
    );

    component.setMode('text');
    component.textQuery = 'Coca';
    component.searchByText();
    fixture.detectChanges();

    expect(productoServiceMock.buscarPorTexto).toHaveBeenCalledWith(
      { texto: 'Coca', skipCount: 0, maxResultCount: 10 },
      { skipHandleError: true }
    );
    expect(fixture.nativeElement.querySelectorAll('[data-testid="product-card"]').length).toBe(1);
  });

  it('debe permitir agregar un producto desde el detalle a la despensa', () => {
    component.openDetail(sampleProduct);
    fixture.detectChanges();

    component.startAddToPantry();
    fixture.detectChanges();

    expect(component.isAddToPantryOpen).toBe(true);
    component.confirmAddToPantry();
    fixture.detectChanges();

    expect(itemDespensaServiceMock.create).toHaveBeenCalled();
    expect(component.addToPantrySuccess).toBe(true);
  });
});
