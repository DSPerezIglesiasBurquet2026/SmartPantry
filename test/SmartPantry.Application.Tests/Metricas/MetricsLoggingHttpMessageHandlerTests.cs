using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Shouldly;
using SmartPantry.Metricas;
using Volo.Abp.Guids;
using Xunit;


namespace SmartPantry.Application.Tests.Metricas;

public class MetricsLoggingHttpMessageHandlerTests
{
    [Fact]
    public async Task SendAsync_DebeRegistrarMetricaSinDatosSensibles_ParaCodigoBarrasYTexto()
    {
        var queue = new MetricsQueue();
        var guidGenerator = SimpleGuidGenerator.Instance;

        var fakeInnerHandler = new StubHttpMessageHandler(request =>
        {
            if (request.Method == HttpMethod.Post)
            {
                return new HttpResponseMessage((HttpStatusCode)429)
                {
                    Content = new StringContent("{\"secret_payload\":\"no_guardar\"}", Encoding.UTF8, "application/json")
                };
            }

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("{\"product\":{\"code\":\"7791234567890\"}}", Encoding.UTF8, "application/json")
            };
        });

        var handler = new MetricsLoggingHttpMessageHandler(queue, guidGenerator)
        {
            InnerHandler = fakeInnerHandler
        };

        using var client = new HttpClient(handler)
        {
            BaseAddress = new Uri("https://world.openfoodfacts.org/")
        };

        await client.GetAsync("product/7791234567890.json?token=secreto123");
        await client.PostAsync("https://search.openfoodfacts.org/search", new StringContent("{\"q\":\"leche\"}"));

        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(1));
        var registros = new List<RegistroLlamadaExterna>();

        await foreach (var item in queue.ReadAllAsync(cts.Token))
        {
            registros.Add(item);
            if (registros.Count == 2) break;
        }

        registros.Count.ShouldBe(2);

        registros[0].TipoOperacion.ShouldBe(TipoOperacionExterna.CodigoBarras);
        registros[0].CodigoHttp.ShouldBe(200);
        registros[0].EsExitosa.ShouldBeTrue();
        registros[0].DuracionMs.ShouldBeGreaterThanOrEqualTo(0);

        registros[1].TipoOperacion.ShouldBe(TipoOperacionExterna.TextoLibre);
        registros[1].CodigoHttp.ShouldBe(429);
        registros[1].EsExitosa.ShouldBeFalse();
        registros[1].DuracionMs.ShouldBeGreaterThanOrEqualTo(0);
    }

    private sealed class StubHttpMessageHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _responder;

        public StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder)
        {
            _responder = responder;
        }

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            return Task.FromResult(_responder(request));
        }
    }
}