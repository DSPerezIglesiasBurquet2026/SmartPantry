using System;
using System.Collections.Generic;
using System.Linq;
using Shouldly;
using Xunit;

namespace SmartPantry.Preferencias;

public class ComparadorPreferenciasDomainService_Tests
{
    private readonly ComparadorPreferenciasDomainService _sut = new();

    private static PreferenciaUsuario Pref(
        bool mostrarAlertas = true,
        string[]? alergenos = null,
        string[]? ingredientes = null)
    {
        var p = new PreferenciaUsuario(Guid.NewGuid(), Guid.NewGuid());
        p.Actualizar(alergenos, ingredientes, mostrarAlertas);
        return p;
    }

    [Fact]
    public void Coincidencia_exacta_genera_Incompatible()
    {
        var r = _sut.EvaluarCompatibilidad(
            new List<string> { "harina", "gluten" }, null, Pref(alergenos: new[] { "gluten" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.Incompatible);
        r.Coincidencias.ShouldBe(new[] { "gluten" });
        r.GeneraAdvertencia.ShouldBeTrue();
    }

    [Fact]
    public void Coincidencia_parcial_ignora_mayusculas_y_acentos()
    {
        var r = _sut.EvaluarCompatibilidad(
            new List<string> { "MANÍ tostado" }, null, Pref(alergenos: new[] { "mani" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.Incompatible);
        r.Coincidencias.ShouldContain("mani");
    }

    [Fact]
    public void Coincidencia_con_tag_de_Open_Food_Facts_genera_Incompatible()
    {
        var r = _sut.EvaluarCompatibilidad(
            null, new List<string> { "en:gluten", "en:soybeans" }, Pref(alergenos: new[] { "Gluten" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.Incompatible);
    }

    [Fact]
    public void Coincidencia_en_ingredientes_vigilados_genera_Incompatible()
    {
        var r = _sut.EvaluarCompatibilidad(
            new List<string> { "Azúcar", "Aceite de Palma" }, new List<string>(),
            Pref(ingredientes: new[] { "aceite de palma" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.Incompatible);
        r.Coincidencias.ShouldBe(new[] { "aceite de palma" });
    }

    [Fact]
    public void Con_ingredientes_y_alergenos_nulos_evalua_con_lo_disponible()
    {
        var r = _sut.EvaluarCompatibilidad(
            new List<string> { "gluten de trigo" }, null, Pref(alergenos: new[] { "gluten" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.Incompatible);
    }

    [Fact]
    public void Ausencia_de_datos_nulos_genera_NoVerificable_RN2()
    {
        var r = _sut.EvaluarCompatibilidad(null, null, Pref(alergenos: new[] { "gluten" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.NoVerificable);
        r.Estado.ShouldNotBe(EstadoVerificacionAlergenos.Seguro);
        r.Mensaje.ShouldBe("Información nutricional incompleta: no es posible verificar alérgenos.");
        r.GeneraAdvertencia.ShouldBeTrue();
    }

    [Fact]
    public void Ausencia_de_datos_con_listas_vacias_o_en_blanco_genera_NoVerificable_RN2()
    {
        var r = _sut.EvaluarCompatibilidad(
            new List<string>(), new List<string> { "  ", "" }, Pref(alergenos: new[] { "gluten" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.NoVerificable);
    }

    [Fact]
    public void Producto_sin_elementos_vigilados_genera_Seguro()
    {
        var r = _sut.EvaluarCompatibilidad(
            new List<string> { "arroz", "sal" }, new List<string> { "en:sesame-seeds" },
            Pref(alergenos: new[] { "gluten", "soja" }, ingredientes: new[] { "azúcar" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.Seguro);
        r.Coincidencias.ShouldBeEmpty();
        r.GeneraAdvertencia.ShouldBeFalse();
    }

    [Fact]
    public void Usuario_con_alertas_apagadas_no_recibe_advertencia_aunque_haya_coincidencia()
    {
        var r = _sut.EvaluarCompatibilidad(
            new List<string> { "gluten" }, null, Pref(mostrarAlertas: false, alergenos: new[] { "gluten" }));

        r.Estado.ShouldBe(EstadoVerificacionAlergenos.AlertasDesactivadas);
        r.GeneraAdvertencia.ShouldBeFalse();
        r.Coincidencias.ShouldBeEmpty();
    }

    [Fact]
    public void Usuario_con_alertas_apagadas_tampoco_recibe_NoVerificable()
    {
        var r = _sut.EvaluarCompatibilidad(null, null, Pref(mostrarAlertas: false));

        r.GeneraAdvertencia.ShouldBeFalse();
    }

    [Fact]
    public void Todo_resultado_incluye_la_leyenda_RN1()
    {
        var incompatible = _sut.EvaluarCompatibilidad(new List<string> { "gluten" }, null, Pref(alergenos: new[] { "gluten" }));
        var noVerificable = _sut.EvaluarCompatibilidad(null, null, Pref());
        var seguro = _sut.EvaluarCompatibilidad(new List<string> { "arroz" }, null, Pref(alergenos: new[] { "gluten" }));
        var apagado = _sut.EvaluarCompatibilidad(null, null, Pref(mostrarAlertas: false));

        foreach (var r in new[] { incompatible, noVerificable, seguro, apagado })
        {
            r.Leyenda.ShouldBe("Aviso: Esta advertencia es solo informativa y no reemplaza el criterio médico.");
        }
    }

    [Fact]
    public void Preferencias_nulas_lanzan_excepcion()
    {
        Should.Throw<ArgumentNullException>(() =>
            _sut.EvaluarCompatibilidad(new List<string> { "x" }, null, null!));
    }
}

public class PreferenciaUsuario_Tests
{
    [Fact]
    public void Actualizar_recorta_descarta_vacios_y_duplicados()
    {
        var p = new PreferenciaUsuario(Guid.NewGuid(), Guid.NewGuid());

        p.Actualizar(new[] { " Gluten ", "gluten", "GLUTEN", "", "  ", "Maní", "mani" }, null, true);

        p.AlergenosVigilados.ShouldBe(new[] { "Gluten", "Maní" });
        p.IngredientesVigilados.ShouldBeEmpty();
    }

    [Fact]
    public void Constructor_rechaza_UserId_vacio()
    {
        Should.Throw<ArgumentException>(() => new PreferenciaUsuario(Guid.NewGuid(), Guid.Empty));
    }

    [Fact]
    public void Actualizar_rechaza_mas_elementos_que_el_limite()
    {
        var p = new PreferenciaUsuario(Guid.NewGuid(), Guid.NewGuid());
        var demasiados = Enumerable.Range(0, PreferenciaUsuarioConsts.MaxItems + 1).Select(i => $"item{i}");

        Should.Throw<Volo.Abp.BusinessException>(() => p.Actualizar(demasiados, null, true));
    }
}