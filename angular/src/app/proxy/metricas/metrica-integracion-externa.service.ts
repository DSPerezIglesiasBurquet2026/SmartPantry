import { RestService, Rest } from '@abp/ng.core';
import { Injectable, inject } from '@angular/core';
import type { ResumenMetricasIntegracionDto } from './models';

@Injectable({
  providedIn: 'root',
})
export class MetricaIntegracionExternaService {
  private restService = inject(RestService);
  apiName = 'Default';

  getResumen = (desde?: string, hasta?: string, config?: Partial<Rest.Config>) =>
    this.restService.request<any, ResumenMetricasIntegracionDto>(
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        url: '/api/app/metrica-integracion-externa/resumen',
        params: { desde, hasta },
      },
      { apiName: this.apiName, ...config }
    );
}
