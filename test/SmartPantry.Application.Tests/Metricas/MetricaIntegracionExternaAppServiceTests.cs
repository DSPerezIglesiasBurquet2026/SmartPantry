using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Shouldly;
using SmartPantry.Metricas;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Modularity;
using Volo.Abp.Security.Claims;
using Xunit;

namespace SmartPantry.Application.Tests.Metricas;

public abstract class MetricaIntegracionExternaAppServiceTests<TStartupModule> : SmartPantryApplicationTestBase<TStartupModule>
    where TStartupModule : IAbpModule
{
    private readonly IMetricaIntegracionExternaAppService _metricaAppService;
    private readonly IRepository<RegistroLlamadaExterna, Guid> _registroRepository;
    private readonly ICurrentPrincipalAccessor _currentPrincipalAccessor;

    protected MetricaIntegracionExternaAppServiceTests()
    {
        _metricaAppService = GetRequiredService<IMetricaIntegracionExternaAppService>();
        _registroRepository = GetRequiredService<IRepository<RegistroLlamadaExterna, Guid>>();
        _currentPrincipalAccessor = GetRequiredService<ICurrentPrincipalAccessor>();
    }

    [Fact]
    public async Task GetResumenAsync_DebeCalcularEstadisticasConsolidadasCorrectamente()
    {
        var ahora = DateTime.UtcNow;

        await WithUnitOfWorkAsync(async () =>
        {
            await _registroRepository.InsertAsync(new RegistroLlamadaExterna(
                Guid.NewGuid(), TipoOperacionExterna.CodigoBarras, 100, 200, ahora.AddMinutes(-10)));

            await _registroRepository.InsertAsync(new RegistroLlamadaExterna(
                Guid.NewGuid(), TipoOperacionExterna.CodigoBarras, 200, 404, ahora.AddMinutes(-8)));

            await _registroRepository.InsertAsync(new RegistroLlamadaExterna(
                Guid.NewGuid(), TipoOperacionExterna.TextoLibre, 300, 200, ahora.AddMinutes(-5)));

            await _registroRepository.InsertAsync(new RegistroLlamadaExterna(
                Guid.NewGuid(), TipoOperacionExterna.TextoLibre, 400, 429, ahora.AddMinutes(-2)));
        });

        var adminPrincipal = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(AbpClaimTypes.UserId, Guid.NewGuid().ToString()),
            new Claim(AbpClaimTypes.UserName, "admin"),
            new Claim(AbpClaimTypes.Role, "admin")
        }, "TestAuth"));

        using (_currentPrincipalAccessor.Change(adminPrincipal))
        {
            var resumen = await _metricaAppService.GetResumenAsync(ahora.AddHours(-1), ahora.AddHours(1));

            resumen.TotalLlamadas.ShouldBe(4);
            resumen.LlamadasExitosas.ShouldBe(2);
            resumen.LlamadasFallidas.ShouldBe(2);
            resumen.TasaExitoPorcentaje.ShouldBe(50.0);
            resumen.TiempoPromedioRespuestaMs.ShouldBe(250.0);

            resumen.ConteoPorCodigoEstado["200"].ShouldBe(2);
            resumen.ConteoPorCodigoEstado["404"].ShouldBe(1);
            resumen.ConteoPorCodigoEstado["429"].ShouldBe(1);

            resumen.ConteoPorTipoOperacion["Codigo"].ShouldBe(2);
            resumen.ConteoPorTipoOperacion["Texto"].ShouldBe(2);
        }
    }

    [Fact]
    public async Task GetResumenAsync_DebeLanzarAbpAuthorizationException_SiUsuarioNoEsAdmin()
    {
        var usuarioRegular = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(AbpClaimTypes.UserId, Guid.NewGuid().ToString()),
            new Claim(AbpClaimTypes.UserName, "usuario.regular"),
            new Claim(AbpClaimTypes.Role, "user")
        }, "TestAuth"));

        using (_currentPrincipalAccessor.Change(usuarioRegular))
        {
            await Should.ThrowAsync<AbpAuthorizationException>(async () =>
            {
                await _metricaAppService.GetResumenAsync();
            });
        }
    }


}