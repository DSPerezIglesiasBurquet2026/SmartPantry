using System;
using System.Collections.Generic;
using System.Linq;
using Volo.Abp;
using Volo.Abp.Domain.Services;

namespace SmartPantry.Preferencias;

public class ComparadorPreferenciasDomainService
    : DomainService, IComparadorPreferenciasDomainService
{
    public EvaluacionAdvertenciaResultado EvaluarCompatibilidad(
        List<string>? ingredientesProducto,
        List<string>? alergenosProducto,
        PreferenciaUsuario preferencias)
    {
        Check.NotNull(preferencias, nameof(preferencias));

        // 1) Alertas apagadas: no se genera advertencia.
        if (!preferencias.MostrarAlertas)
        {
            return EvaluacionAdvertenciaResultado.AlertasDesactivadas();
        }

        // 2) RN-2: sin datos (ni ingredientes ni alérgenos) => NO VERIFICABLE, jamás "seguro".
        var elementosProducto = Normalizar(ingredientesProducto)
            .Concat(Normalizar(alergenosProducto))
            .ToList();

        if (elementosProducto.Count == 0)
        {
            return EvaluacionAdvertenciaResultado.NoVerificable();
        }

        // 3) Coincidencia exacta o parcial, insensible a mayúsculas/acentos.
        var coincidencias = new List<string>();
        var yaEvaluados = new HashSet<string>();

        foreach (var vigilado in preferencias.AlergenosVigilados.Concat(preferencias.IngredientesVigilados))
        {
            var clave = TextoNormalizador.Normalizar(vigilado);
            if (clave.Length == 0 || !yaEvaluados.Add(clave))
            {
                continue;
            }

            if (elementosProducto.Any(e => e.Contains(clave, StringComparison.Ordinal)))
            {
                coincidencias.Add(vigilado);
            }
        }

        return coincidencias.Count > 0
            ? EvaluacionAdvertenciaResultado.Incompatible(coincidencias)
            : EvaluacionAdvertenciaResultado.Seguro();
    }

    private static IEnumerable<string> Normalizar(IEnumerable<string>? valores) =>
        (valores ?? Enumerable.Empty<string>())
            .Select(TextoNormalizador.Normalizar)
            .Where(v => v.Length > 0);
}