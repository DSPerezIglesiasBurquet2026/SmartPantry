using System;
using System.ComponentModel.DataAnnotations;

namespace SmartPantry.Despensa;

public class CreateItemDespensaDto
{
    public Guid ProductoId { get; set; }
    public decimal? Cantidad { get; set; }
    public string? Unidad { get; set; }
    public DateTime? FechaVencimiento { get; set; }

    [StringLength(500, ErrorMessage = "La longitud máxima de la nota es de 500 caracteres.")]
    public string? Nota { get; set; }
}