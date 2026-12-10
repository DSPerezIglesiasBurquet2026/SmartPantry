using System;
using Volo.Abp.Domain.Entities.Auditing;

namespace SmartPantry.Metricas;

public class RegistroLlamadaExterna : CreationAuditedEntity<Guid>
{
    public TipoOperacionExterna TipoOperacion { get; private set; }
    public long DuracionMs { get; private set; }
    public int CodigoHttp { get; private set; }
    public bool EsExitosa { get; private set; }
    public DateTime FechaUtc { get; private set; }

    protected RegistroLlamadaExterna()
    {
        // Requerido por EF Core
    }

    public RegistroLlamadaExterna(
        Guid id,
        TipoOperacionExterna tipoOperacion,
        long duracionMs,
        int codigoHttp,
        DateTime? fechaUtc = null)
        : base(id)
    {
        TipoOperacion = tipoOperacion;
        DuracionMs = duracionMs < 0 ? 0 : duracionMs;
        CodigoHttp = codigoHttp;
        EsExitosa = codigoHttp >= 200 && codigoHttp < 300;
        FechaUtc = fechaUtc ?? DateTime.UtcNow;
    }
}