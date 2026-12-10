import type { EstadoVerificacionAlergenos } from './estado-verificacion-alergenos.enum';

export interface EvaluacionAdvertenciaProductoDto {
  estado?: EstadoVerificacionAlergenos;
  mensaje?: string;
  coincidencias?: string[];
  leyenda?: string;
  generaAdvertencia?: boolean;
}

export interface PreferenciaUsuarioDto {
  alergenosVigilados?: string[];
  ingredientesVigilados?: string[];
  mostrarAlertas?: boolean;
}

export interface UpdatePreferenciaUsuarioDto {
  alergenosVigilados?: string[];
  ingredientesVigilados?: string[];
  mostrarAlertas?: boolean;
}
