using System.ComponentModel.DataAnnotations;
using SmartPantry;
namespace SmartPantry.Productos;

public class CreateProductoDto
{
    /// <summary>
    /// Opcional: si el catálogo externo no informa código de barras se envía null.
    /// Nunca se debe enviar un código ficticio.
    /// </summary>
    [StringLength(ProductoConsts.MaxCodigoBarrasLength)]
    public string? CodigoBarras { get; set; }

    [Required]
    [StringLength(ProductoConsts.MaxNombreLength)]
    public string Nombre { get; set; }

    [Required]
    [StringLength(ProductoConsts.MaxMarcaLength)]
    public string Marca { get; set; }
}

