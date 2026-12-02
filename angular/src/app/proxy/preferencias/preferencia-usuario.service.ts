import { RestService, Rest } from '@abp/ng.core';
import { Injectable, inject } from '@angular/core';
import type { PreferenciaUsuarioDto, UpdatePreferenciaUsuarioDto } from './models';

@Injectable({
  providedIn: 'root',
})
export class PreferenciaUsuarioService {
  private restService = inject(RestService);
  apiName = 'Default';

  getMiPreferencia = (config?: Partial<Rest.Config>) =>
    this.restService.request<any, PreferenciaUsuarioDto>(
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        url: '/api/app/preferencia-usuario/mi-preferencia',
      },
      { apiName: this.apiName, ...config }
    );

  updateMiPreferencia = (input: UpdatePreferenciaUsuarioDto, config?: Partial<Rest.Config>) =>
    this.restService.request<any, PreferenciaUsuarioDto>(
      {
        method: 'PUT',
        headers: { Accept: 'application/json' },
        url: '/api/app/preferencia-usuario/mi-preferencia',
        body: input,
      },
      { apiName: this.apiName, ...config }
    );
}
