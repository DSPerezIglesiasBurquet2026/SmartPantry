import type { EntityDto, PagedResultRequestDto } from '@abp/ng.core';
import type { EstadoBusquedaProducto } from './estado-busqueda-producto.enum';
import type { EvaluacionAdvertenciaProductoDto } from '../preferencias/models';

export interface BuscarProductoPorCodigoInputDto {
  barcode: string;
}

export interface BuscarProductoPorTextoInputDto extends PagedResultRequestDto {
  texto: string;
}

export interface CreateProductoDto {
  codigoBarras?: string | null;
  nombre: string;
  marca: string;
}

export interface CreateUpdateProductoDto {
  codigoBarras?: string | null;
  nombre: string;
  marca: string;
}

export interface ProductoDto extends EntityDto<string> {
  codigoBarras?: string | null;
  nombre?: string;
  marca?: string;
}

export interface ResultadoBusquedaProductoDto {
  barcode?: string;
  nombre?: string | null;
  marca?: string | null;
  imagenUrl?: string | null;
  categorias?: string[];
  ingredientes?: string[];
  alergenos?: string[];
  nutriScore?: string | null;
  novaGroup?: string | null;
  estado?: EstadoBusquedaProducto;
  encontrado?: boolean;
  mensajeError?: string | null;
  advertencia?: EvaluacionAdvertenciaProductoDto | null;
}
