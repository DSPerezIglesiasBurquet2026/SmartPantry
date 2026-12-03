using System.Collections.Generic;
using System.Threading;
using System.Threading.Channels;
using System.Threading.Tasks;
using SmartPantry.Metricas;
using Volo.Abp.DependencyInjection;

namespace SmartPantry.Metricas;

public class MetricsQueue : IMetricsQueue, ISingletonDependency
{
    private readonly Channel<RegistroLlamadaExterna> _channel;

    public MetricsQueue()
    {
        var options = new BoundedChannelOptions(10_000)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        };
        _channel = Channel.CreateBounded<RegistroLlamadaExterna>(options);
    }

    public ValueTask EnqueueAsync(RegistroLlamadaExterna registro, CancellationToken cancellationToken = default)
    {
        return _channel.Writer.WriteAsync(registro, cancellationToken);
    }

    public IAsyncEnumerable<RegistroLlamadaExterna> ReadAllAsync(CancellationToken cancellationToken)
    {
        return _channel.Reader.ReadAllAsync(cancellationToken);
    }
}