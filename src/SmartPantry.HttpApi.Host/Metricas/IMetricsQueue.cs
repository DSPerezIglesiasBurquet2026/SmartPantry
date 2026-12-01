using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using SmartPantry.Metricas;

namespace SmartPantry.Metricas;

public interface IMetricsQueue
{
    ValueTask EnqueueAsync(RegistroLlamadaExterna registro, CancellationToken cancellationToken = default);
    IAsyncEnumerable<RegistroLlamadaExterna> ReadAllAsync(CancellationToken cancellationToken);
}