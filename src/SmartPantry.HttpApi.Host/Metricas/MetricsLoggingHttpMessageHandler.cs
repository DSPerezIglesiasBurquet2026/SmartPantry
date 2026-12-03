using System;
using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Guids;

namespace SmartPantry.Metricas;

public class MetricsLoggingHttpMessageHandler : DelegatingHandler, ITransientDependency
{
	private readonly IMetricsQueue _metricsQueue;
	private readonly IGuidGenerator _guidGenerator;

	public MetricsLoggingHttpMessageHandler(
		IMetricsQueue metricsQueue,
		IGuidGenerator guidGenerator)
	{
		_metricsQueue = metricsQueue;
		_guidGenerator = guidGenerator;
	}

	protected override async Task<HttpResponseMessage> SendAsync(
		HttpRequestMessage request,
		CancellationToken cancellationToken)
	{
		var tipoOperacion = DeterminarTipoOperacion(request);
		var fechaInicioUtc = DateTime.UtcNow;
		var stopwatch = Stopwatch.StartNew();
		var codigoHttp = 0;

		try
		{
			var response = await base.SendAsync(request, cancellationToken);
			stopwatch.Stop();
			codigoHttp = (int)response.StatusCode;
			return response;
		}
		catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
		{
			stopwatch.Stop();
			codigoHttp = (int)HttpStatusCode.GatewayTimeout; // 504
			throw;
		}
		catch (HttpRequestException ex)
		{
			stopwatch.Stop();
			codigoHttp = ex.StatusCode.HasValue
				? (int)ex.StatusCode.Value
				: (int)HttpStatusCode.ServiceUnavailable; // 503
			throw;
		}
		finally
		{
			if (codigoHttp > 0)
			{
				var registro = new RegistroLlamadaExterna(
					_guidGenerator.Create(),
					tipoOperacion,
					stopwatch.ElapsedMilliseconds,
					codigoHttp,
					fechaInicioUtc);

				await _metricsQueue.EnqueueAsync(registro, CancellationToken.None);
			}
		}
	}

	private static TipoOperacionExterna DeterminarTipoOperacion(HttpRequestMessage request)
	{
		if (request.Method == HttpMethod.Post)
		{
			return TipoOperacionExterna.TextoLibre;
		}

		var path = request.RequestUri?.AbsolutePath ?? string.Empty;
		if (path.Contains("/search", StringComparison.OrdinalIgnoreCase))
		{
			return TipoOperacionExterna.TextoLibre;
		}

		return TipoOperacionExterna.CodigoBarras;
	}
}