import { mapEnumToOptions } from '@abp/ng.core';

export enum EstadoVerificacionAlergenos {
  NoVerificable = 0,
  Seguro = 1,
  Incompatible = 2,
  AlertasDesactivadas = 3,
}

export const estadoVerificacionAlergenosOptions = mapEnumToOptions(EstadoVerificacionAlergenos);
