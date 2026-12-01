using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Uow;

namespace SmartPantry.Metricas;

public class MetricsPersistenceBackgroundService : BackgroundService
{
    private readonly IMetricsQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<MetricsPersistenceBackgroundService> _logger;

    public MetricsPersistenceBackgroundService(
        IMetricsQueue queue,
        IServiceScopeFactory scopeFactory,
        ILogger<MetricsPersistenceBackgroundService> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var registro in _queue.ReadAllAsync(stoppingToken))
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var uowManager = scope.ServiceProvider.GetRequiredService<IUnitOfWorkManager>();
                var repository = scope.ServiceProvider.GetRequiredService<IRepository<RegistroLlamadaExterna, Guid>>();

                using var uow = uowManager.Begin(requiresNew: true, isTransactional: true);
                await repository.InsertAsync(registro, autoSave: true, cancellationToken: stoppingToken);
                await uow.CompleteAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "No se pudo persistir métrica de llamada externa.");
            }
        }
    }
}