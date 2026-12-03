import type { AuditedEntityDto } from '@abp/ng.core';
export interface ItemDespensaDto extends AuditedEntityDto<string> {
  productoId?: string;
  productoNombre?: string;
  cantidad?: number;
  unidad?: string;
  fechaVencimiento?: string;
  consumido: boolean;
  nota?: string;
}

export interface CreateItemDespensaDto {
  productoId?: string;
  cantidad?: number;
  unidad?: string;
  fechaVencimiento?: string;
  nota?: string;
}

export interface UpdateItemDespensaDto {
  cantidad?: number;
  unidad?: string;
  fechaVencimiento?: string;
  nota?: string;
}
