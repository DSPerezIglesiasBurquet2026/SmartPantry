using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using SmartPantry.Permissions;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;

namespace SmartPantry.Metricas;

[Authorize(SmartPantryPermissions.Admin)]
public class MetricaIntegracionExternaAppService : SmartPantryAppService, IMetricaIntegracionExternaAppService
{
    private readonly IRepository<RegistroLlamadaExterna, Guid> _registroRepository;

    public MetricaIntegracionExternaAppService(
        IRepository<RegistroLlamadaExterna, Guid> registroRepository)
    {
        _registroRepository = registroRepository;
    }

    public async Task<ResumenMetricasIntegracionDto> GetResumenAsync(DateTime? desde = null, DateTime? hasta = null)
    {
        if (!CurrentUser.IsInRole("admin"))
        {
            throw new AbpAuthorizationException("Acceso denegado: se requiere rol de administrador.");
        }

        var queryable = await _registroRepository.GetQueryableAsync();

        if (desde.HasValue)
        {
            var desdeUtc = DateTime.SpecifyKind(desde.Value, DateTimeKind.Utc);
            queryable = queryable.Where(x => x.FechaUtc >= desdeUtc);
        }

        if (hasta.HasValue)
        {
            var hastaUtc = DateTime.SpecifyKind(hasta.Value, DateTimeKind.Utc);
            queryable = queryable.Where(x => x.FechaUtc <= hastaUtc);
        }

        var registros = await AsyncExecuter.ToListAsync(queryable);

        var total = registros.Count;
        var exitosas = registros.Count(x => x.EsExitosa);
        var fallidas = total - exitosas;

        var tasaExito = total > 0
            ? Math.Round((double)exitosas * 100.0 / total, 2)
            : 0.0;

        var promedioMs = total > 0
            ? Math.Round(registros.Average(x => x.DuracionMs), 2)
            : 0.0;

        var conteoPorCodigo = registros
            .GroupBy(x => x.CodigoHttp.ToString())
            .OrderBy(g => g.Key)
            .ToDictionary(g => g.Key, g => g.Count());

        var conteoPorOperacion = new Dictionary<string, int>
        {
            ["Codigo"] = registros.Count(x => x.TipoOperacion == TipoOperacionExterna.CodigoBarras),
            ["Texto"] = registros.Count(x => x.TipoOperacion == TipoOperacionExterna.TextoLibre)
        };

        return new ResumenMetricasIntegracionDto
        {
            TotalLlamadas = total,
            LlamadasExitosas = exitosas,
            LlamadasFallidas = fallidas,
            TasaExitoPorcentaje = tasaExito,
            TiempoPromedioRespuestaMs = promedioMs,
            ConteoPorCodigoEstado = conteoPorCodigo,
            ConteoPorTipoOperacion = conteoPorOperacion
        };
    }
}