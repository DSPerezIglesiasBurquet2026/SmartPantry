using System;
using System.ComponentModel.DataAnnotations;

namespace SmartPantry.Despensa;

public class UpdateItemDespensaDto
{
    // Validación de servidor: cantidad no negativa
    [Range(0, double.MaxValue, ErrorMessage = "La cantidad no puede ser negativa.")]
    public decimal? Cantidad { get; set; }

    // Validación de servidor: longitud de la unidad
    [StringLength(50, ErrorMessage = "La longitud máxima de la unidad es de 50 caracteres.")]
    public string Unidad { get; set; }

    // El tipo DateTime? actúa como validación implícita de fecha válida
    public DateTime? FechaVencimiento { get; set; }

    [StringLength(500, ErrorMessage = "La longitud máxima de la nota es de 500 caracteres.")]
    public string? Nota { get; set; }
}