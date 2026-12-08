using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Shouldly;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Entities;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Modularity;
using Volo.Abp.Security.Claims;
using Xunit;

namespace SmartPantry.Productos;

/// <summary>
/// RF-08: guardar y recuperar un producto, y evitar otro registro para el mismo código de barras.
/// Usa la base real de los tests (SQLite en memoria), sin red ni mocks.
/// La clase concreta vive en SmartPantry.EntityFrameworkCore.Tests (mismo patrón que Ownership).
/// </summary>
public abstract class ProductoAppService_Persistencia_Tests<TStartupModule>
    : SmartPantryApplicationTestBase<TStartupModule>
    where TStartupModule : IAbpModule
{
    private readonly IProductoAppService _productoService;
    private readonly IRepository<Producto, Guid> _productoRepository;
    private readonly ICurrentPrincipalAccessor _currentPrincipalAccessor;

    // Códigos de prueba (no colisionan con los seeders)
    private const string Codigo1 = "7791234567890";
    private const string Codigo2 = "7791234567906";
    private const string Codigo3 = "7791234567913";

    protected ProductoAppService_Persistencia_Tests()
    {
        _productoService = GetRequiredService<IProductoAppService>();
        _productoRepository = GetRequiredService<IRepository<Producto, Guid>>();
        _currentPrincipalAccessor = GetRequiredService<ICurrentPrincipalAccessor>();
    }

    private static CreateProductoDto NuevoProducto(
        string? codigo = Codigo1, string nombre = "Yerba Mate", string marca = "Marca Uno") =>
        new() { CodigoBarras = codigo, Nombre = nombre, Marca = marca };

    private Task<ProductoDto> CrearAsync(string? codigo, string nombre = "Producto") =>
        _productoService.CreateAsync(NuevoProducto(codigo, nombre));

    // ---------- Guardar y recuperar ----------

    [Fact]
    public async Task RF08_Guarda_un_producto_nuevo_y_lo_recupera_por_id()
    {
        var creado = await _productoService.CreateAsync(NuevoProducto());

        creado.Id.ShouldNotBe(Guid.Empty);

        // Recuperado por el AppService
        var recuperado = await _productoService.GetAsync(creado.Id);
        recuperado.CodigoBarras.ShouldBe(Codigo1);
        recuperado.Nombre.ShouldBe("Yerba Mate");
        recuperado.Marca.ShouldBe("Marca Uno");

        // Y realmente persistido en la base (no solo devuelto en memoria)
        var enBase = await WithUnitOfWorkAsync(() => _productoRepository.GetAsync(creado.Id));
        enBase.CodigoBarras.ShouldBe(Codigo1);
    }

    [Fact]
    public async Task RF08_Normaliza_con_trim_antes_de_guardar()
    {
        var creado = await _productoService.CreateAsync(
            NuevoProducto("  " + Codigo1 + "  ", "  Yerba Mate  ", "  Marca Uno  "));

        var recuperado = await _productoService.GetAsync(creado.Id);
        recuperado.CodigoBarras.ShouldBe(Codigo1);
        recuperado.Nombre.ShouldBe("Yerba Mate");
        recuperado.Marca.ShouldBe("Marca Uno");
    }

    // ---------- Código de barras único ----------

    [Fact]
    public async Task RF08_Rechaza_un_segundo_producto_con_el_mismo_codigo_de_barras()
    {
        await CrearAsync(Codigo1, "Primero");

        using var _ = ComoAdmin();

        var ex = await Should.ThrowAsync<BusinessException>(async () =>
            await _productoService.CreateAsync(NuevoProducto(Codigo1, "Segundo", "Otra marca")));

        ex.Code.ShouldBe(ProductoConsts.ErrorCodigoBarrasDuplicado);

        // Sigue habiendo un único registro con ese código, y es el primero
        var conEseCodigo = await WithUnitOfWorkAsync(() =>
            _productoRepository.GetListAsync(p => p.CodigoBarras == Codigo1));
        conEseCodigo.Count.ShouldBe(1);
        conEseCodigo[0].Nombre.ShouldBe("Primero");
    }

    [Fact]
    public async Task RF08_El_duplicado_se_detecta_aunque_el_codigo_venga_con_espacios()
    {
        await CrearAsync(Codigo1);

        await Should.ThrowAsync<BusinessException>(async () =>
            await _productoService.CreateAsync(NuevoProducto("  " + Codigo1 + " ")));
    }

    [Fact]
    public async Task RF08_Actualizar_con_el_codigo_de_otro_producto_es_rechazado()
    {
        await CrearAsync(Codigo1, "Primero");
        var segundo = await CrearAsync(Codigo2, "Segundo");

        using var _ = ComoAdmin();

        var ex = await Should.ThrowAsync<BusinessException>(async () =>
            await _productoService.UpdateAsync(segundo.Id, new CreateUpdateProductoDto
            {
                CodigoBarras = Codigo1,
                Nombre = "Segundo",
                Marca = "Marca"
            }));

        ex.Code.ShouldBe(ProductoConsts.ErrorCodigoBarrasDuplicado);

        // El segundo conserva su código original
        (await _productoService.GetAsync(segundo.Id)).CodigoBarras.ShouldBe(Codigo2);
    }

    [Fact]
    public async Task RF08_Dos_productos_sin_codigo_de_barras_coexisten_y_no_colisionan()
    {
        var primero = await _productoService.CreateAsync(
            NuevoProducto(null, "Mermelada Casera", "Feria Local"));
        var segundo = await _productoService.CreateAsync(
            NuevoProducto("   ", "Pan Artesanal", "Panadería Sur"));

        primero.Id.ShouldNotBe(segundo.Id);
        primero.CodigoBarras.ShouldBeNull();
        segundo.CodigoBarras.ShouldBeNull();

        var enBasePrimero = await WithUnitOfWorkAsync(() => _productoRepository.GetAsync(primero.Id));
        var enBaseSegundo = await WithUnitOfWorkAsync(() => _productoRepository.GetAsync(segundo.Id));
        enBasePrimero.CodigoBarras.ShouldBeNull();
        enBaseSegundo.CodigoBarras.ShouldBeNull();
    }

    [Fact]
    public async Task RF08_Actualizar_quitando_codigo_de_barras_guarda_null_y_permite_otro_sin_codigo()
    {
        await CrearAsync(null, "Sin Código Inicial");
        var conCodigo = await CrearAsync(Codigo1, "Producto Editado");

        using (ComoAdmin())
        {
            await _productoService.UpdateAsync(conCodigo.Id, new CreateUpdateProductoDto
        {
            CodigoBarras = "  ",
            Nombre = "Producto Editado",
            Marca = "Marca Uno"
        });

        }

        var actualizado = await _productoService.GetAsync(conCodigo.Id);
        actualizado.CodigoBarras.ShouldBeNull();
    }

    // ---------- Resto del CRUD (cubre ProductoAppService) ----------

    [Fact]
    public async Task Actualiza_un_producto_existente_conservando_su_propio_codigo()
    {
        var creado = await CrearAsync(Codigo1, "Antes");

        using (ComoAdmin())
        {
            await _productoService.UpdateAsync(creado.Id, new CreateUpdateProductoDto
        {
            CodigoBarras = Codigo1,   // mismo código: no cuenta como duplicado
            Nombre = "Después",
            Marca = "Marca Nueva"
        });

        }

        var actualizado = await _productoService.GetAsync(creado.Id);
        actualizado.Nombre.ShouldBe("Después");
        actualizado.Marca.ShouldBe("Marca Nueva");
        actualizado.CodigoBarras.ShouldBe(Codigo1);
    }

    [Fact]
    public async Task Elimina_un_producto_y_ya_no_se_puede_recuperar()
    {
        var creado = await CrearAsync(Codigo1);

        using (ComoAdmin())
        {
            await _productoService.DeleteAsync(creado.Id);
        }

        await Should.ThrowAsync<EntityNotFoundException>(async () =>
            await _productoService.GetAsync(creado.Id));
    }

    [Fact]
    public async Task Listado_ordena_por_nombre_por_defecto_y_pagina()
    {
        await CrearAsync(Codigo1, "Cebada");
        await CrearAsync(Codigo2, "Arroz");
        await CrearAsync(Codigo3, "Bizcochos");
        var codigos = new[] { Codigo1, Codigo2, Codigo3 };

        var lista = await _productoService.GetListAsync(new PagedAndSortedResultRequestDto
        {
            MaxResultCount = 100
        });

        lista.TotalCount.ShouldBeGreaterThanOrEqualTo(3);
        lista.Items
            .Where(i => codigos.Contains(i.CodigoBarras))
            .Select(i => i.Nombre)
            .ToList()
            .ShouldBe(new[] { "Arroz", "Bizcochos", "Cebada" });

        var primeraPagina = await _productoService.GetListAsync(new PagedAndSortedResultRequestDto
        {
            SkipCount = 0,
            MaxResultCount = 1
        });
        primeraPagina.Items.Count.ShouldBe(1);
    }

    private IDisposable ComoAdmin() =>
        _currentPrincipalAccessor.Change(new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(AbpClaimTypes.UserId, Guid.NewGuid().ToString()),
            new Claim(AbpClaimTypes.UserName, "admin"),
            new Claim(AbpClaimTypes.Role, "admin")
        }, "TestAuth")));

    private IDisposable ComoUsuarioComun() =>
        _currentPrincipalAccessor.Change(new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(AbpClaimTypes.UserId, Guid.NewGuid().ToString()),
            new Claim(AbpClaimTypes.UserName, "usuario.regular"),
            new Claim(AbpClaimTypes.Role, "user")
        }, "TestAuth")));

    [Fact]
    public async Task RF04_UpdateAsync_UsuarioComunSinPermiso_DebeLanzarAbpAuthorizationException_YNoModificar()
    {
        var creado = await CrearAsync(Codigo1, "Producto Original");
        using (ComoUsuarioComun())
        {
            await Should.ThrowAsync<AbpAuthorizationException>(async () =>
                await _productoService.UpdateAsync(creado.Id, new CreateUpdateProductoDto
                {
                    CodigoBarras = Codigo1, Nombre = "Nombre Alterado", Marca = "Marca Alterada"
                }));
        }
        var enBase = await _productoService.GetAsync(creado.Id);
        enBase.Nombre.ShouldBe("Producto Original");
    }

    [Fact]
    public async Task RF04_DeleteAsync_UsuarioComunSinPermiso_DebeLanzarAbpAuthorizationException_YNoEliminar()
    {
        var creado = await CrearAsync(Codigo1, "Producto Protegido");
        using (ComoUsuarioComun())
        {
            await Should.ThrowAsync<AbpAuthorizationException>(async () =>
                await _productoService.DeleteAsync(creado.Id));
        }
        (await _productoService.GetAsync(creado.Id)).Nombre.ShouldBe("Producto Protegido");
    }

    [Fact]
    public async Task RF04_UpdateAsync_Y_DeleteAsync_Anonimo_DebeLanzarAbpAuthorizationException()
    {
        var creado = await CrearAsync(Codigo1, "Producto Anonimo Test");
        using (_currentPrincipalAccessor.Change(new ClaimsPrincipal(new ClaimsIdentity())))
        {
            await Should.ThrowAsync<AbpAuthorizationException>(async () =>
                await _productoService.UpdateAsync(creado.Id, new CreateUpdateProductoDto
                {
                    CodigoBarras = Codigo1, Nombre = "Cambio Anonimo", Marca = "Marca"
                }));
            await Should.ThrowAsync<AbpAuthorizationException>(async () =>
                await _productoService.DeleteAsync(creado.Id));
        }
        (await _productoService.GetAsync(creado.Id)).Nombre.ShouldBe("Producto Anonimo Test");
    }

    [Fact]
    public async Task RF04_Admin_PuedeActualizarYEliminarProducto()
    {
        var creado = await CrearAsync(Codigo1, "Producto Admin");
        using (ComoAdmin())
        {
            var actualizado = await _productoService.UpdateAsync(creado.Id, new CreateUpdateProductoDto
            {
                CodigoBarras = Codigo1, Nombre = "Producto Editado Por Admin", Marca = "Marca Admin"
            });
            actualizado.Nombre.ShouldBe("Producto Editado Por Admin");
            await _productoService.DeleteAsync(creado.Id);
        }
        await Should.ThrowAsync<EntityNotFoundException>(async () => await _productoService.GetAsync(creado.Id));
    }
}