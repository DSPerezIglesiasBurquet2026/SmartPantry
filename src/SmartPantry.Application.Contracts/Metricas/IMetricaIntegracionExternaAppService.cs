using System;
using System.Threading.Tasks;
using Volo.Abp.Application.Services;

namespace SmartPantry.Metricas;

public interface IMetricaIntegracionExternaAppService : IApplicationService
{
    Task<ResumenMetricasIntegracionDto> GetResumenAsync(DateTime? desde = null, DateTime? hasta = null);
}