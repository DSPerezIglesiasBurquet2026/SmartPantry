import { CoreModule } from '@abp/ng.core';
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  MetricaIntegracionExternaService,
  ResumenMetricasIntegracionDto,
} from '../proxy/metricas';

export type RangoFechaMetricas = '24h' | '7d' | 'all';

export interface DesgloseItem {
  clave: string;
  cantidad: number;
  porcentaje: number;
}

@Component({
  selector: 'app-admin-metrics',
  standalone: true,
  imports: [CommonModule, CoreModule, FormsModule],
  templateUrl: './admin-metrics.component.html',
  styleUrl: './admin-metrics.component.scss',
})
export class AdminMetricsComponent implements OnInit {
  private readonly metricaService = inject(MetricaIntegracionExternaService);

  metrics = signal<ResumenMetricasIntegracionDto | null>(null);
  selectedRange = signal<RangoFechaMetricas>('7d');
  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  hasData = computed(() => {
    const data = this.metrics();
    return (data?.totalLlamadas ?? 0) > 0;
  });

  tasaExitoColorClass = computed(() => {
    const data = this.metrics();
    if (!data || (data.totalLlamadas ?? 0) === 0) {
      return 'text-muted';
    }
    const tasa = data.tasaExitoPorcentaje ?? 0;
    if (tasa > 95) {
      return 'text-success';
    }
    if (tasa >= 80) {
      return 'text-warning';
    }
    return 'text-danger';
  });

  tasaExitoBadgeClass = computed(() => {
    const data = this.metrics();
    if (!data || (data.totalLlamadas ?? 0) === 0) {
      return 'bg-secondary';
    }
    const tasa = data.tasaExitoPorcentaje ?? 0;
    if (tasa > 95) {
      return 'bg-success';
    }
    if (tasa >= 80) {
      return 'bg-warning text-dark';
    }
    return 'bg-danger';
  });

  llamadasRateLimitYServidor = computed(() => {
    const conteo = this.metrics()?.conteoPorCodigoEstado;
    if (!conteo) {
      return 0;
    }
    return Object.entries(conteo).reduce((acc, [codigo, cantidad]) => {
      const codeNum = Number(codigo);
      if (codeNum === 429 || (codeNum >= 500 && codeNum < 600)) {
        return acc + cantidad;
      }
      return acc;
    }, 0);
  });

  desgloseCodigosHttp = computed<DesgloseItem[]>(() => {
    const data = this.metrics();
    const total = data?.totalLlamadas ?? 0;
    if (!data?.conteoPorCodigoEstado || total === 0) {
      return [];
    }
    return Object.entries(data.conteoPorCodigoEstado)
      .map(([clave, cantidad]) => ({
        clave,
        cantidad,
        porcentaje: Math.round((cantidad * 1000) / total) / 10,
      }))
      .sort((a, b) => Number(a.clave) - Number(b.clave));
  });

  desgloseOperaciones = computed<DesgloseItem[]>(() => {
    const data = this.metrics();
    const total = data?.totalLlamadas ?? 0;
    if (!data?.conteoPorTipoOperacion || total === 0) {
      return [];
    }
    return Object.entries(data.conteoPorTipoOperacion).map(([clave, cantidad]) => ({
      clave,
      cantidad,
      porcentaje: Math.round((cantidad * 1000) / total) / 10,
    }));
  });

  ngOnInit(): void {
    this.cargarMetricas();
  }

  cargarMetricas(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { desde, hasta } = this.calcularRangoFechas(this.selectedRange());

    this.metricaService.getResumen(desde, hasta, { skipHandleError: true }).subscribe({
      next: data => {
        this.metrics.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.metrics.set(null);
        this.errorMessage.set('::Metrics:ErrorLoading');
        this.isLoading.set(false);
      },
    });
  }

  onRangeChange(rango: RangoFechaMetricas): void {
    this.selectedRange.set(rango);
    this.cargarMetricas();
  }

  getCodigoDescripcionKey(codigo: string): string {
    switch (codigo) {
      case '200':
        return '::Metrics:Http200';
      case '404':
        return '::Metrics:Http404';
      case '429':
        return '::Metrics:Http429';
      case '500':
      case '502':
      case '503':
      case '504':
        return '::Metrics:Http5xx';
      default:
        return '::Metrics:HttpOther';
    }
  }

  getCodigoBadgeClass(codigo: string): string {
    const codeNum = Number(codigo);
    if (codeNum >= 200 && codeNum < 300) {
      return 'bg-success';
    }
    if (codeNum === 404) {
      return 'bg-secondary';
    }
    if (codeNum === 429) {
      return 'bg-warning text-dark';
    }
    if (codeNum >= 500) {
      return 'bg-danger';
    }
    return 'bg-info text-dark';
  }

  getOperacionLabelKey(clave: string): string {
    if (clave === 'Codigo') {
      return '::Metrics:BarcodeSearch';
    }
    if (clave === 'Texto') {
      return '::Metrics:TextSearch';
    }
    return clave;
  }

  private calcularRangoFechas(rango: RangoFechaMetricas): { desde?: string; hasta?: string } {
    if (rango === 'all') {
      return {};
    }

    const ahora = new Date();
    const desde = new Date(ahora);

    if (rango === '24h') {
      desde.setHours(ahora.getHours() - 24);
    } else if (rango === '7d') {
      desde.setDate(ahora.getDate() - 7);
    }

    return {
      desde: desde.toISOString(),
      hasta: ahora.toISOString(),
    };
  }
}
