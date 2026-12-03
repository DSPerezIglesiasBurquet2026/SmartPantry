import { CoreModule, LocalizationPipe } from '@abp/ng.core';
import { Pipe, PipeTransform } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MetricaIntegracionExternaService,
  ResumenMetricasIntegracionDto,
} from '../proxy/metricas';
import { AdminMetricsComponent } from './admin-metrics.component';

@Pipe({
  name: 'abpLocalization',
  standalone: true,
})
class MockLocalizationPipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe('AdminMetricsComponent', () => {
  let fixture: ComponentFixture<AdminMetricsComponent>;
  let component: AdminMetricsComponent;
  let mockMetricaService: {
    getResumen: ReturnType<typeof vi.fn>;
  };

  const mockResumen: ResumenMetricasIntegracionDto = {
    totalLlamadas: 120,
    llamadasExitosas: 115,
    llamadasFallidas: 5,
    tasaExitoPorcentaje: 95.83,
    tiempoPromedioRespuestaMs: 245,
    conteoPorCodigoEstado: {
      '200': 115,
      '404': 2,
      '429': 2,
      '503': 1,
    },
    conteoPorTipoOperacion: {
      Codigo: 80,
      Texto: 40,
    },
  };

  beforeEach(async () => {
    mockMetricaService = {
      getResumen: vi.fn().mockReturnValue(of(mockResumen)),
    };

    await TestBed.configureTestingModule({
      imports: [AdminMetricsComponent],
      providers: [
        { provide: MetricaIntegracionExternaService, useValue: mockMetricaService },
      ],
    })
      .overrideComponent(AdminMetricsComponent, {
        remove: { imports: [CoreModule, LocalizationPipe] },
        add: { imports: [MockLocalizationPipe] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AdminMetricsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe cargar y renderizar las tarjetas KPI y tablas con los datos del servicio', () => {
    expect(mockMetricaService.getResumen).toHaveBeenCalledTimes(1);

    const kpiTotal = fixture.debugElement.query(By.css('[data-testid="kpi-total"]'));
    const kpiSuccess = fixture.debugElement.query(By.css('[data-testid="kpi-success-rate"]'));
    const kpiErrors = fixture.debugElement.query(By.css('[data-testid="kpi-errors"]'));
    const kpiLatency = fixture.debugElement.query(By.css('[data-testid="kpi-latency"]'));

    expect(kpiTotal.nativeElement.textContent).toContain('120');
    expect(kpiSuccess.nativeElement.textContent).toContain('95.83%');
    expect(kpiSuccess.nativeElement.className).toContain('text-success');
    expect(kpiErrors.nativeElement.textContent).toContain('5');
    expect(kpiLatency.nativeElement.textContent).toContain('245');
    expect(component.llamadasRateLimitYServidor()).toBe(3);

    const httpTable = fixture.debugElement.query(By.css('[data-testid="http-codes-table"]'));
    const opsTable = fixture.debugElement.query(By.css('[data-testid="operations-table"]'));
    expect(httpTable.nativeElement.textContent).toContain('200');
    expect(httpTable.nativeElement.textContent).toContain('429');
    expect(opsTable.nativeElement.textContent).toContain('::Metrics:BarcodeSearch');
    expect(opsTable.nativeElement.textContent).toContain('::Metrics:TextSearch');
  });

  it('debe renderizar el estado de error cuando el servicio falla (ej. usuario no admin)', () => {
    mockMetricaService.getResumen.mockReturnValueOnce(
      throwError(() => ({ status: 403, message: 'Forbidden' }))
    );

    component.cargarMetricas();
    fixture.detectChanges();

    const errorAlert = fixture.debugElement.query(By.css('[data-testid="metrics-error"]'));
    const kpis = fixture.debugElement.query(By.css('[data-testid="metrics-kpis"]'));

    expect(errorAlert).not.toBeNull();
    expect(errorAlert.nativeElement.textContent).toContain('::Metrics:ErrorLoading');
    expect(kpis).toBeNull();
  });

  it('debe volver a solicitar los datos al servicio al hacer clic en el botón de refrescar', () => {
    expect(mockMetricaService.getResumen).toHaveBeenCalledTimes(1);

    const refreshBtn = fixture.debugElement.query(By.css('[data-testid="refresh-metrics-btn"]'));
    refreshBtn.nativeElement.click();
    fixture.detectChanges();

    expect(mockMetricaService.getResumen).toHaveBeenCalledTimes(2);
  });

  it('debe mostrar el estado vacío cuando no hay llamadas registradas en el período', () => {
    mockMetricaService.getResumen.mockReturnValueOnce(
      of({
        totalLlamadas: 0,
        llamadasExitosas: 0,
        llamadasFallidas: 0,
        tasaExitoPorcentaje: 0,
        tiempoPromedioRespuestaMs: 0,
        conteoPorCodigoEstado: {},
        conteoPorTipoOperacion: { Codigo: 0, Texto: 0 },
      })
    );

    component.onRangeChange('24h');
    fixture.detectChanges();

    const emptyState = fixture.debugElement.query(By.css('[data-testid="metrics-empty"]'));
    expect(emptyState).not.toBeNull();
    expect(emptyState.nativeElement.textContent).toContain('::Metrics:EmptyTitle');
  });
});
