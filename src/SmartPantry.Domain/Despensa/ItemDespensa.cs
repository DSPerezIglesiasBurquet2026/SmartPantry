using System;
using Volo.Abp.Domain.Entities.Auditing;

namespace SmartPantry.Despensa;

public class ItemDespensa : FullAuditedAggregateRoot<Guid>
{
    public const int MaxNotaLength = 500;

    public Guid PropietarioId { get; private set; }
    public Guid ProductoId { get; private set; }
    public DateTime? FechaVencimiento { get; private set; }
    public bool Consumido { get; private set; }
    public decimal? Cantidad { get; set; }
    public string? Unidad { get; set; } // El '?' lo hace opcional y mapeable a NULL
    public string? Nota { get; private set; }

    private ItemDespensa() { }

    public ItemDespensa(
        Guid id,
        Guid propietarioId,
        Guid productoId,
        DateTime? fechaVencimiento = null,
        string? nota = null) : base(id)
    {
        PropietarioId = propietarioId;
        ProductoId = productoId;
        FechaVencimiento = fechaVencimiento;
        Consumido = false;
        ActualizarNota(nota);
    }

    public void ActualizarFechaVencimiento(DateTime? nuevaFecha)
    {
        FechaVencimiento = nuevaFecha;
    }

    public void MarcarComoConsumido()
    {
        Consumido = true;
    }

    public void ActualizarNota(string? nuevaNota)
    {
        var limpia = nuevaNota?.Trim();
        Nota = string.IsNullOrEmpty(limpia) ? null : limpia;
    }
}