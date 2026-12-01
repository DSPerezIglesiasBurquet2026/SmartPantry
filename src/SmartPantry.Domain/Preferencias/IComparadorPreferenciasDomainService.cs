using System.Collections.Generic;
using Volo.Abp.Domain.Services;

namespace SmartPantry.Preferencias;

public interface IComparadorPreferenciasDomainService : IDomainService
{
    EvaluacionAdvertenciaResultado EvaluarCompatibilidad(
        List<string>? ingredientesProducto,
        List<string>? alergenosProducto,
        PreferenciaUsuario preferencias);
}