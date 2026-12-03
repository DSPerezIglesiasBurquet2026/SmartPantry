// Prueba de integración OBLIGATORIA RF-12. Sigue el patrón del template de ABP:
// la clase es abstracta y genérica en el módulo de arranque; la versión concreta (con SQLite en memoria)
// vive en SmartPantry.EntityFrameworkCore.Tests (ver EfCoreRF12_AdvertenciaPreferencias_Tests.cs).
//
// Usa: AppServices REALES + repositorio EF Core REAL + servicio de dominio REAL.
// Solo se sustituyen ICurrentUser y el catálogo externo (Open Food Facts).
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using Shouldly;
using SmartPantry.ClientesExternos;
using SmartPantry.Productos;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Modularity;
using Volo.Abp.Users;
using Xunit;

namespace SmartPantry.Preferencias;

public abstract class RF12_AdvertenciaPreferencias_Tests<TStartupModule>
	: SmartPantryApplicationTestBase<TStartupModule>
	where TStartupModule : IAbpModule
{
	private const string Barcode = "7790001234567";

	// Los inicializadores de campo corren ANTES del constructor base (que invoca AfterAddApplication).
	private readonly Guid _userId = Guid.NewGuid();
	private readonly IExternalProductCatalogClient _catalogoExterno = Substitute.For<IExternalProductCatalogClient>();

	private readonly IPreferenciaUsuarioAppService _preferenciasApp;
	private readonly IProductoAppService _productoApp;
	private readonly IRepository<PreferenciaUsuario, Guid> _repositorio;

	protected RF12_AdvertenciaPreferencias_Tests()
	{
		_preferenciasApp = GetRequiredService<IPreferenciaUsuarioAppService>();
		_productoApp = GetRequiredService<IProductoAppService>();
		_repositorio = GetRequiredService<IRepository<PreferenciaUsuario, Guid>>();
	}

	protected override void AfterAddApplication(IServiceCollection services)
	{
		var currentUser = Substitute.For<ICurrentUser>();
		currentUser.Id.Returns(_userId);
		currentUser.IsAuthenticated.Returns(true);

		services.AddSingleton(currentUser);
		services.AddSingleton(_catalogoExterno);
	}

	private Task<ResultadoBusquedaProductoDto> ConsultarProducto() =>
		_productoApp.GetBuscarPorCodigoAsync(new BuscarProductoPorCodigoInputDto { Barcode = Barcode });

	private Task GuardarPreferencias(bool mostrarAlertas, params string[] alergenos) =>
		_preferenciasApp.UpdateMiPreferenciaAsync(new UpdatePreferenciaUsuarioDto
		{
			AlergenosVigilados = new List<string>(alergenos),
			MostrarAlertas = mostrarAlertas
		});

	[Fact]
	public async Task RF12_Con_preferencia_persistida_gluten_un_producto_con_gluten_genera_advertencia_activa()
	{
		await GuardarPreferencias(true, "gluten");
		(await _preferenciasApp.GetMiPreferenciaAsync()).AlergenosVigilados.ShouldContain("gluten");

		_catalogoExterno.GetByBarcodeAsync(Barcode).Returns(new ExternalProductDto
		{
			Barcode = Barcode,
			Name = "Pan lactal",
			Ingredients = "Harina de trigo, agua, sal",
			Allergens = new() { "en:gluten" }
		});

		var resultado = await ConsultarProducto();

		resultado.Estado.ShouldBe(EstadoBusquedaProducto.Encontrado);
		resultado.Advertencia.ShouldNotBeNull();
		resultado.Advertencia!.Estado.ShouldBe(EstadoVerificacionAlergenos.Incompatible);
		resultado.Advertencia.GeneraAdvertencia.ShouldBeTrue();
		resultado.Advertencia.Coincidencias.ShouldContain("gluten");
		resultado.Advertencia.Leyenda.ShouldBe(AdvertenciaConsts.Leyenda);
	}

	[Fact]
	public async Task RF12_Producto_con_alergenos_nulos_es_NoVerificable_y_NO_ausencia_de_riesgo()
	{
		await GuardarPreferencias(true, "gluten");

		_catalogoExterno.GetByBarcodeAsync(Barcode).Returns(new ExternalProductDto
		{
			Barcode = Barcode,
			Name = "Galletitas Genéricas",
			Ingredients = null,
			Allergens = null!
		});

		var resultado = await ConsultarProducto();

		resultado.Estado.ShouldBe(EstadoBusquedaProducto.Encontrado);
		resultado.Advertencia.ShouldNotBeNull();
		resultado.Advertencia!.Estado.ShouldBe(EstadoVerificacionAlergenos.NoVerificable);
		resultado.Advertencia.Estado.ShouldNotBe(EstadoVerificacionAlergenos.Seguro);
		resultado.Advertencia.Mensaje.ShouldBe(AdvertenciaConsts.MensajeNoVerificable);
		resultado.Advertencia.Leyenda.ShouldBe(AdvertenciaConsts.Leyenda);
	}

	[Fact]
	public async Task Usuario_con_alertas_apagadas_no_recibe_advertencia_aunque_el_producto_tenga_gluten()
	{
		await GuardarPreferencias(false, "gluten");

		_catalogoExterno.GetByBarcodeAsync(Barcode).Returns(new ExternalProductDto
		{
			Barcode = Barcode,
			Name = "Pan lactal",
			Allergens = new() { "en:gluten" }
		});

		var resultado = await ConsultarProducto();

		resultado.Advertencia.ShouldNotBeNull();
		resultado.Advertencia!.Estado.ShouldBe(EstadoVerificacionAlergenos.AlertasDesactivadas);
		resultado.Advertencia.GeneraAdvertencia.ShouldBeFalse();
		resultado.Advertencia.Coincidencias.ShouldBeEmpty();
	}

	[Fact]
	public async Task Actualizar_varias_veces_mantiene_una_sola_fila_por_usuario()
	{
		await _preferenciasApp.GetMiPreferenciaAsync();
		await GuardarPreferencias(false, "soja");
		await GuardarPreferencias(true, "maní");

		var final = await _preferenciasApp.GetMiPreferenciaAsync();
		final.AlergenosVigilados.ShouldBe(new[] { "maní" });
		final.MostrarAlertas.ShouldBeTrue();

		var filas = await WithUnitOfWorkAsync(() => _repositorio.CountAsync(x => x.UserId == _userId));
		filas.ShouldBe(1);
	}

	[Fact]
	public async Task Consultar_un_producto_sin_preferencias_guardadas_no_inserta_filas()
	{
		_catalogoExterno.GetByBarcodeAsync(Barcode).Returns(new ExternalProductDto
		{
			Barcode = Barcode,
			Name = "Arroz",
			Ingredients = "Arroz"
		});

		await ConsultarProducto();

		var filas = await WithUnitOfWorkAsync(() => _repositorio.CountAsync(x => x.UserId == _userId));
		filas.ShouldBe(0);
	}
}