
export interface ResumenMetricasIntegracionDto {
  totalLlamadas?: number;
  llamadasExitosas?: number;
  llamadasFallidas?: number;
  tasaExitoPorcentaje?: number;
  tiempoPromedioRespuestaMs?: number;
  conteoPorCodigoEstado?: Record<string, number>;
  conteoPorTipoOperacion?: Record<string, number>;
}
