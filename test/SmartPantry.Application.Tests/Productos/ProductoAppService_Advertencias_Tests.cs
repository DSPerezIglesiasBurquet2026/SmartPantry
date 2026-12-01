// Tests unitarios (mocks) de cómo ProductoAppService adjunta la advertencia RF-12.
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using Shouldly;
using SmartPantry.ClientesExternos;
using SmartPantry.Preferencias;
using Volo.Abp.Domain.Repositories;
using Xunit;

namespace SmartPantry.Productos;

public class ProductoAppService_Advertencias_Tests
{
    private const string Barcode = "3017620422003";

    private readonly IExternalProductCatalogClient _catalogo = Substitute.For<IExternalProductCatalogClient>();
    private readonly IAdvertenciaProductoEvaluador _evaluador = Substitute.For<IAdvertenciaProductoEvaluador>();
    private readonly ProductoAppService _appService;

    public ProductoAppService_Advertencias_Tests()
    {
        _appService = new ProductoAppService(
            Substitute.For<IRepository<Producto, Guid>>(),
            _catalogo,
            NullLogger<ProductoAppService>.Instance,
            _evaluador);
    }

    private Task<ResultadoBusquedaProductoDto> Buscar() =>
        _appService.GetBuscarPorCodigoAsync(new BuscarProductoPorCodigoInputDto { Barcode = Barcode });

    [Fact]
    public async Task Producto_encontrado_incluye_la_advertencia_evaluada()
    {
        _catalogo.GetByBarcodeAsync(Barcode).Returns(new ExternalProductDto
        {
            Barcode = Barcode,
            Name = "Nutella",
            Ingredients = "Azúcar, aceite de palma, avellanas",
            Allergens = new() { "en:nuts" }
        });

        var esperada = new EvaluacionAdvertenciaProductoDto
        {
            Estado = EstadoVerificacionAlergenos.Incompatible,
            Mensaje = "Se detectaron coincidencias con tus preferencias: aceite de palma.",
            Coincidencias = new() { "aceite de palma" },
            GeneraAdvertencia = true
        };
        _evaluador.EvaluarAsync(Arg.Any<List<string>?>(), Arg.Any<List<string>?>()).Returns(esperada);

        var result = await Buscar();

        result.Advertencia.ShouldBeSameAs(esperada);
        await _evaluador.Received(1).EvaluarAsync(
            Arg.Is<List<string>?>(l => l != null && l.Contains("Azúcar, aceite de palma, avellanas")),
            Arg.Is<List<string>?>(l => l != null && l.Contains("en:nuts")));
    }

    [Fact]
    public async Task Datos_ausentes_se_pasan_como_listas_vacias_sin_inventar_valores_RN2()
    {
        _catalogo.GetByBarcodeAsync(Barcode).Returns(new ExternalProductDto
        {
            Barcode = Barcode,
            Name = "Galletitas Genéricas",
            Ingredients = null,
            Allergens = null!
        });

        await Buscar();

        await _evaluador.Received(1).EvaluarAsync(
            Arg.Is<List<string>?>(l => l != null && l.Count == 0),
            Arg.Is<List<string>?>(l => l != null && l.Count == 0));
    }

    [Fact]
    public async Task Producto_no_encontrado_no_evalua_advertencias()
    {
        _catalogo.GetByBarcodeAsync(Barcode).Returns((ExternalProductDto?)null);

        var result = await Buscar();

        result.Estado.ShouldBe(EstadoBusquedaProducto.NoEncontrado);
        result.Advertencia.ShouldBeNull();
        await _evaluador.DidNotReceiveWithAnyArgs().EvaluarAsync(default, default);
    }

    [Fact]
    public async Task Error_del_catalogo_externo_no_evalua_advertencias()
    {
        _catalogo.GetByBarcodeAsync(Barcode).ThrowsAsync(new TaskCanceledException("Timeout"));

        var result = await Buscar();

        result.Estado.ShouldBe(EstadoBusquedaProducto.ServicioNoDisponible);
        result.Advertencia.ShouldBeNull();
        await _evaluador.DidNotReceiveWithAnyArgs().EvaluarAsync(default, default);
    }

    [Fact]
    public async Task Si_falla_la_evaluacion_el_producto_sigue_encontrado_y_queda_NoVerificable_nunca_Seguro()
    {
        _catalogo.GetByBarcodeAsync(Barcode).Returns(new ExternalProductDto { Barcode = Barcode, Name = "Pan" });
        _evaluador.EvaluarAsync(Arg.Any<List<string>?>(), Arg.Any<List<string>?>())
            .ThrowsAsync(new InvalidOperationException("db caída"));

        var result = await Buscar();

        result.Estado.ShouldBe(EstadoBusquedaProducto.Encontrado);
        result.MensajeError.ShouldBeNull();
        result.Advertencia.ShouldNotBeNull();
        result.Advertencia!.Estado.ShouldBe(EstadoVerificacionAlergenos.NoVerificable);
        result.Advertencia.Estado.ShouldNotBe(EstadoVerificacionAlergenos.Seguro);
        result.Advertencia.Leyenda.ShouldBe(AdvertenciaConsts.Leyenda);
    }
}