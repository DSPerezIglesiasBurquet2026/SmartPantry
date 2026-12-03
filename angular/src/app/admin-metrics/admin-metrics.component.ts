import { CoreModule } from '@abp/ng.core';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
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

  metrics: ResumenMetricasIntegracionDto | null = null;
  selectedRange: RangoFechaMetricas = '7d';
  isLoading = false;
  errorMessage: string | null = null;

  ngOnInit(): void {
    this.cargarMetricas();
  }

  cargarMetricas(): void {
    this.isLoading = true;
    this.errorMessage = null;

    const { desde, hasta } = this.calcularRangoFechas(this.selectedRange);

    this.metricaService.getResumen(desde, hasta).subscribe({
      next: data => {
        this.metrics = data;
        this.isLoading = false;
      },
      error: () => {
        this.metrics = null;
        this.errorMessage = '::Metrics:ErrorLoading';
        this.isLoading = false;
      },
    });
  }

  onRangeChange(rango: RangoFechaMetricas): void {
    this.selectedRange = rango;
    this.cargarMetricas();
  }

  get hasData(): boolean {
    return !!this.metrics && this.metrics.totalLlamadas > 0;
  }

  get tasaExitoColorClass(): string {
    if (!this.metrics || this.metrics.totalLlamadas === 0) {
      return 'text-muted';
    }
    if (this.metrics.tasaExitoPorcentaje > 95) {
      return 'text-success';
    }
    if (this.metrics.tasaExitoPorcentaje >= 80) {
      return 'text-warning';
    }
    return 'text-danger';
  }

  get tasaExitoBadgeClass(): string {
    if (!this.metrics || this.metrics.totalLlamadas === 0) {
      return 'bg-secondary';
    }
    if (this.metrics.tasaExitoPorcentaje > 95) {
      return 'bg-success';
    }
    if (this.metrics.tasaExitoPorcentaje >= 80) {
      return 'bg-warning text-dark';
    }
    return 'bg-danger';
  }

  get llamadasRateLimitYServidor(): number {
    if (!this.metrics?.conteoPorCodigoEstado) {
      return 0;
    }
    return Object.entries(this.metrics.conteoPorCodigoEstado).reduce((acc, [codigo, cantidad]) => {
      const codeNum = Number(codigo);
      if (codeNum === 429 || (codeNum >= 500 && codeNum < 600)) {
        return acc + cantidad;
      }
      return acc;
    }, 0);
  }

  get desgloseCodigosHttp(): DesgloseItem[] {
    if (!this.metrics?.conteoPorCodigoEstado || this.metrics.totalLlamadas === 0) {
      return [];
    }
    const total = this.metrics.totalLlamadas;
    return Object.entries(this.metrics.conteoPorCodigoEstado)
      .map(([clave, cantidad]) => ({
        clave,
        cantidad,
        porcentaje: Math.round((cantidad * 1000) / total) / 10,
      }))
      .sort((a, b) => Number(a.clave) - Number(b.clave));
  }

  get desgloseOperaciones(): DesgloseItem[] {
    if (!this.metrics?.conteoPorTipoOperacion || this.metrics.totalLlamadas === 0) {
      return [];
    }
    const total = this.metrics.totalLlamadas;
    return Object.entries(this.metrics.conteoPorTipoOperacion).map(([clave, cantidad]) => ({
      clave,
      cantidad,
      porcentaje: Math.round((cantidad * 1000) / total) / 10,
    }));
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
