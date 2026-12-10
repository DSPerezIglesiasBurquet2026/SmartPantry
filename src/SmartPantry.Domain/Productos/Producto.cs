using System;
using Volo.Abp;
using Volo.Abp.Domain.Entities.Auditing;
using SmartPantry;

namespace SmartPantry.Productos;

public class Producto : FullAuditedAggregateRoot<Guid>
{
    /// <summary>
    /// Código de barras informado por el catálogo externo. <c>null</c> significa que el
    /// catálogo no lo informó: nunca se genera un identificador ficticio.
    /// </summary>
    public string? CodigoBarras { get; private set; }
    public string Nombre { get; private set; }
    public string Marca { get; private set; }

    private Producto() { }

    public Producto(Guid id, string? codigoBarras, string nombre, string marca) : base(id)
    {
        SetCodigoBarras(codigoBarras);
        SetNombre(nombre);
        SetMarca(marca);
    }

    public void SetCodigoBarras(string? codigoBarras)
    {
        if (string.IsNullOrWhiteSpace(codigoBarras))
        {
            CodigoBarras = null;
            return;
        }

        var normalizado = codigoBarras.Trim();
        Check.Length(normalizado, nameof(codigoBarras), ProductoConsts.MaxCodigoBarrasLength);
        CodigoBarras = normalizado;
    }

    public void SetNombre(string nombre)
    {
        Check.NotNullOrWhiteSpace(nombre, nameof(nombre), ProductoConsts.MaxNombreLength);
        Nombre = nombre.Trim();
    }

    public void SetMarca(string marca)
    {
        Check.NotNullOrWhiteSpace(marca, nameof(marca), ProductoConsts.MaxMarcaLength);
        Marca = marca.Trim();
    }
}