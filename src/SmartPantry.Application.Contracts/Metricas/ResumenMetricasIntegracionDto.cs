using System.Collections.Generic;

namespace SmartPantry.Metricas;

public class ResumenMetricasIntegracionDto
{
    public long TotalLlamadas { get; set; }
    public long LlamadasExitosas { get; set; }
    public long LlamadasFallidas { get; set; }
    public double TasaExitoPorcentaje { get; set; }
    public double TiempoPromedioRespuestaMs { get; set; }
    public Dictionary<string, int> ConteoPorCodigoEstado { get; set; } = new();
    public Dictionary<string, int> ConteoPorTipoOperacion { get; set; } = new(); // "Codigo", "Texto"
}