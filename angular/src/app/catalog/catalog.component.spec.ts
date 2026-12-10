import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { CatalogComponent } from './catalog.component';
import { ProductoService } from '../proxy/productos/producto.service';
import { ItemDespensaService } from '../proxy/despensa/item-despensa.service';
import { EstadoBusquedaProducto } from '../proxy/productos/estado-busqueda-producto.enum';
import { EstadoVerificacionAlergenos } from '../proxy/preferencias/estado-verificacion-alergenos.enum';
import { ResultadoBusquedaProductoDto } from '../proxy/productos/models';

const FAKE_BARCODE = '0000000000000';
const RN1_TEXT = 'Esta aplicación es informativa y no brinda diagnóstico ni indicación médica.';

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

  /** Producto del catálogo sin código de barras (vacío, solo espacios o nulo). */
  const withoutBarcode = (barcode: string | null): ResultadoBusquedaProductoDto =>
  ({ ...sampleProduct, barcode: barcode as string });

  /** Producto con la evaluación RF-12 que calcula el backend. */
  const withEvaluation = (
    estado: EstadoVerificacionAlergenos,
    coincidencias: string[] = [],
    mensaje = '',
    base: ResultadoBusquedaProductoDto = sampleProduct
  ): ResultadoBusquedaProductoDto =>
    ({
      ...base,
      advertencia: {
        estado,
        coincidencias,
        mensaje,
        leyenda: RN1_TEXT,
        generaAdvertencia: estado !== EstadoVerificacionAlergenos.Seguro,
      },
    }) as ResultadoBusquedaProductoDto;

  const evaluationEl = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('[data-testid="pantry-evaluation"]');

  const clickByTestId = (testId: string): void => {
    const el: HTMLElement | null = fixture.nativeElement.querySelector(
      `[data-testid="${testId}"]`
    );
    expect(el, `no existe [data-testid="${testId}"]`).toBeTruthy();
    el!.click();
    fixture.detectChanges();
  };

  const startAddFor = (product: ResultadoBusquedaProductoDto) => {
    component.openDetail(product);
    fixture.detectChanges();
    component.startAddToPantry();
    fixture.detectChanges();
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

  // --- Código de barras faltante (nunca se inventa uno) ---

  describe('alta de producto sin código de barras', () => {
    it.each([
      ['vacío', ''],
      ['solo espacios', '   '],
      ['nulo', null],
    ])('crea el Producto con el código faltante cuando el catálogo lo informa %s', (_label, barcode) => {
      startAddFor(withoutBarcode(barcode));

      expect(productoServiceMock.create).toHaveBeenCalledTimes(1);
      const payload = productoServiceMock.create.mock.calls[0][0];
      expect(payload.codigoBarras).toBeUndefined();
      expect(payload.codigoBarras).not.toBe(FAKE_BARCODE);
      expect(payload.nombre).toBe('Coca-Cola Sabor Original');
      expect(payload.marca).toBe('Coca-Cola');
      expect(component.isAddToPantryOpen).toBe(true);
    });

    it('no busca duplicados por código cuando el producto no tiene código', () => {
      startAddFor(withoutBarcode(null));

      expect(productoServiceMock.getList).not.toHaveBeenCalled();
    });

    it('no fusiona dos productos distintos sin código: crea un Producto para cada uno', () => {
      startAddFor(withoutBarcode(null));
      component.cancelAddToPantry();
      startAddFor({ ...withoutBarcode(null), nombre: 'Galletitas Dulces', marca: 'Marca B' });

      expect(productoServiceMock.create).toHaveBeenCalledTimes(2);
      expect(productoServiceMock.create.mock.calls[0][0].nombre).toBe('Coca-Cola Sabor Original');
      expect(productoServiceMock.create.mock.calls[1][0].nombre).toBe('Galletitas Dulces');
      for (const [payload] of productoServiceMock.create.mock.calls) {
        expect(payload.codigoBarras).toBeUndefined();
      }
    });

    it('permite completar el alta en la despensa sin código de barras', () => {
      startAddFor(withoutBarcode(null));

      component.confirmAddToPantry();
      fixture.detectChanges();

      expect(itemDespensaServiceMock.create).toHaveBeenCalledTimes(1);
      expect(itemDespensaServiceMock.create.mock.calls[0][0].productoId).toBe('prod-1');
      expect(component.addToPantrySuccess).toBe(true);
    });
  });

  describe('alta de producto con código de barras', () => {
    it('reutiliza el Producto existente con el mismo código', () => {
      productoServiceMock.getList.mockReturnValue(
        of({ items: [{ id: 'existing-1', codigoBarras: '7790895000997' }], totalCount: 1 })
      );

      startAddFor(sampleProduct);

      expect(productoServiceMock.create).not.toHaveBeenCalled();
      expect(component.pantryForm.value.productoId).toBe('existing-1');
    });

    it('crea el Producto con el código recortado cuando no existe', () => {
      startAddFor({ ...sampleProduct, barcode: '  7790895000997 ' });

      expect(productoServiceMock.create).toHaveBeenCalledTimes(1);
      expect(productoServiceMock.create.mock.calls[0][0].codigoBarras).toBe('7790895000997');
    });
  });

  // --- RF-12 al agregar a la despensa ---

  describe('evaluación de preferencias al agregar a la despensa (RF-12)', () => {
    it('muestra la advertencia informativa con las coincidencias y no bloquea el alta', () => {
      startAddFor(
        withEvaluation(
          EstadoVerificacionAlergenos.Incompatible,
          ['Azúcar'],
          'Contiene un ingrediente que vigilás.'
        )
      );

      const el = evaluationEl();
      expect(el).toBeTruthy();
      expect(el!.getAttribute('data-kind')).toBe('incompatible');
      expect(el!.textContent).toContain('Advertencia informativa');
      expect(el!.textContent).toContain('Azúcar');
      expect(el!.textContent).toContain('Contiene un ingrediente que vigilás.');
      expect(el!.textContent).toContain(RN1_TEXT);

      component.confirmAddToPantry();
      fixture.detectChanges();

      expect(itemDespensaServiceMock.create).toHaveBeenCalledTimes(1);
      expect(component.addToPantrySuccess).toBe(true);
      // El resultado de RF-12 sigue visible después del alta.
      expect(evaluationEl()!.getAttribute('data-kind')).toBe('incompatible');
    });

    it('mantiene "No verificable" cuando el backend lo informa', () => {
      startAddFor(withEvaluation(EstadoVerificacionAlergenos.NoVerificable));

      const el = evaluationEl();
      expect(el!.getAttribute('data-kind')).toBe('unverifiable');
      expect(el!.textContent).toContain('No verificable');
      expect(el!.textContent).not.toContain('Sin coincidencias detectadas');
    });

    it('nunca presenta como sin coincidencias un producto sin ingredientes (RN-2)', () => {
      startAddFor(
        withEvaluation(EstadoVerificacionAlergenos.Seguro, [], '', {
          ...sampleProduct,
          ingredientes: [],
        })
      );

      expect(evaluationEl()!.getAttribute('data-kind')).toBe('unverifiable');
      expect(evaluationEl()!.textContent).not.toContain('Sin coincidencias detectadas');
    });

    it('nunca presenta como sin coincidencias un producto sin alérgenos (RN-2)', () => {
      startAddFor(
        withEvaluation(EstadoVerificacionAlergenos.Seguro, [], '', {
          ...sampleProduct,
          alergenos: [],
        })
      );

      expect(evaluationEl()!.getAttribute('data-kind')).toBe('unverifiable');
    });

    it('marca como "No verificable" cuando falta la evaluación y faltan datos del producto', () => {
      startAddFor({ ...sampleProduct, ingredientes: [], alergenos: [] });

      expect(evaluationEl()!.getAttribute('data-kind')).toBe('unverifiable');
    });

    it('informa "sin coincidencias" solo con datos completos y sin advertencias', () => {
      startAddFor(withEvaluation(EstadoVerificacionAlergenos.Seguro));

      const el = evaluationEl();
      expect(el!.getAttribute('data-kind')).toBe('clear');
      expect(el!.textContent).toContain('Sin coincidencias detectadas');
    });

    it('no muestra el bloque cuando no hay evaluación y el producto tiene datos completos', () => {
      startAddFor(sampleProduct);

      expect(evaluationEl()).toBeNull();
      expect(component.isAddToPantryOpen).toBe(true);
    });

    it('no muestra advertencia ni "No verificable" cuando el usuario tiene las alertas desactivadas', () => {
      startAddFor(
        withEvaluation(EstadoVerificacionAlergenos.AlertasDesactivadas, [], '', {
          ...sampleProduct,
          ingredientes: [],
          alergenos: [],
        })
      );

      expect(evaluationEl()).toBeNull();
      expect(component.isAddToPantryOpen).toBe(true);
    });

    it('limpia la evaluación al cancelar el alta y al cerrar el detalle', () => {
      startAddFor(withEvaluation(EstadoVerificacionAlergenos.NoVerificable));
      expect(evaluationEl()).toBeTruthy();

      // Se usan los botones reales (un clic marca la vista para refrescar, como en la app).
      clickByTestId('cancel-add-pantry');
      expect(component.pantryEvaluation).toBeNull();
      expect(evaluationEl()).toBeNull();

      clickByTestId('add-to-pantry-button');
      expect(evaluationEl()).toBeTruthy();

      clickByTestId('footer-close-button');
      expect(component.pantryEvaluation).toBeNull();
      expect(fixture.nativeElement.querySelector('[data-testid="detail-modal"]')).toBeNull();
    });
  });
});
