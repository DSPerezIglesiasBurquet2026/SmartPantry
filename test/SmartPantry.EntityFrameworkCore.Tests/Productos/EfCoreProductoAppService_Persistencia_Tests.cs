// Va en: SmartPantry\test\SmartPantry.EntityFrameworkCore.Tests\Productos\EfCoreProductoAppService_Persistencia_Tests.cs
// Copiá el atributo [Collection] y el módulo EXACTAMENTE como en
// EfCoreItemDespensaAppService_Ownership_Tests (si allí usan otro nombre, usá ese).
using System;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Shouldly;
using SmartPantry.EntityFrameworkCore;
using Volo.Abp.Domain.Repositories;
using Xunit;

namespace SmartPantry.Productos;

[Collection(SmartPantryTestConsts.CollectionDefinitionName)]
public class EfCoreProductoAppService_Persistencia_Tests
    : ProductoAppService_Persistencia_Tests<SmartPantryEntityFrameworkCoreTestModule>
{
    /// <summary>
    /// Red de seguridad a nivel de base: aunque se saltee el AppService y se inserte
    /// directo por el repositorio, el índice único sobre CodigoBarras rechaza el duplicado.
    /// Si este test falla, falta HasIndex(CodigoBarras).IsUnique() en el DbContext (y su migración).
    /// </summary>
    [Fact]
    public async Task RF08_El_indice_unico_de_la_base_rechaza_un_codigo_de_barras_repetido()
    {
        var repositorio = GetRequiredService<IRepository<Producto, Guid>>();
        const string codigo = "7799999999991";

        await WithUnitOfWorkAsync(async () =>
            await repositorio.InsertAsync(
                new Producto(Guid.NewGuid(), codigo, "Original", "Marca"),
                autoSave: true));

        await Should.ThrowAsync<DbUpdateException>(async () =>
            await WithUnitOfWorkAsync(async () =>
                await repositorio.InsertAsync(
                    new Producto(Guid.NewGuid(), codigo, "Duplicado", "Marca"),
                    autoSave: true)));

        var conEseCodigo = await WithUnitOfWorkAsync(() =>
            repositorio.GetListAsync(p => p.CodigoBarras == codigo));
        conEseCodigo.Count.ShouldBe(1);
    }

    [Fact]
    public async Task RF08_El_indice_unico_filtrado_permite_multiples_productos_con_codigo_null()
    {
        var repositorio = GetRequiredService<IRepository<Producto, Guid>>();

        var p1 = await WithUnitOfWorkAsync(async () =>
            await repositorio.InsertAsync(
                new Producto(Guid.NewGuid(), null, "Producto Sin Código 1", "Marca A"),
                autoSave: true));

        var p2 = await WithUnitOfWorkAsync(async () =>
            await repositorio.InsertAsync(
                new Producto(Guid.NewGuid(), "  ", "Producto Sin Código 2", "Marca B"),
                autoSave: true));

        p1.CodigoBarras.ShouldBeNull();
        p2.CodigoBarras.ShouldBeNull();

        var sinCodigo = await WithUnitOfWorkAsync(() =>
            repositorio.GetListAsync(p => p.CodigoBarras == null));
        sinCodigo.Count.ShouldBeGreaterThanOrEqualTo(2);
    }
}