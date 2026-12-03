using System;
using System.Collections.Generic;

namespace SmartPantry.Preferencias;

public class EvaluacionAdvertenciaResultado
{
    public EstadoVerificacionAlergenos Estado { get; }

    public string Mensaje { get; }

    public IReadOnlyList<string> Coincidencias { get; }

    /// <summary>RN-1: presente en TODO resultado.</summary>
    public string Leyenda => AdvertenciaConsts.Leyenda;

    /// <summary>True si la UI debe mostrar una advertencia (incompatible o no verificable).</summary>
    public bool GeneraAdvertencia =>
        Estado == EstadoVerificacionAlergenos.Incompatible ||
        Estado == EstadoVerificacionAlergenos.NoVerificable;

    private EvaluacionAdvertenciaResultado(
        EstadoVerificacionAlergenos estado,
        string mensaje,
        IReadOnlyList<string>? coincidencias = null)
    {
        Estado = estado;
        Mensaje = mensaje;
        Coincidencias = coincidencias ?? Array.Empty<string>();
    }

    public static EvaluacionAdvertenciaResultado NoVerificable() =>
        new(EstadoVerificacionAlergenos.NoVerificable, AdvertenciaConsts.MensajeNoVerificable);

    public static EvaluacionAdvertenciaResultado Seguro() =>
        new(EstadoVerificacionAlergenos.Seguro, AdvertenciaConsts.MensajeSeguro);

    public static EvaluacionAdvertenciaResultado AlertasDesactivadas() =>
        new(EstadoVerificacionAlergenos.AlertasDesactivadas, AdvertenciaConsts.MensajeAlertasDesactivadas);

    public static EvaluacionAdvertenciaResultado Incompatible(IReadOnlyList<string> coincidencias) =>
        new(
            EstadoVerificacionAlergenos.Incompatible,
            AdvertenciaConsts.PrefijoIncompatible + string.Join(", ", coincidencias) + ".",
            coincidencias);
}