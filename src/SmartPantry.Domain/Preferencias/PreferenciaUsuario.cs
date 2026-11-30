using System;
using System.Collections.Generic;
using System.Linq;
using Volo.Abp;
using Volo.Abp.Domain.Entities.Auditing;

namespace SmartPantry.Preferencias;

public class PreferenciaUsuario : FullAuditedAggregateRoot<Guid>
{
    public Guid UserId { get; private set; }

    public List<string> AlergenosVigilados { get; private set; } = new();

    public List<string> IngredientesVigilados { get; private set; } = new();

    public bool MostrarAlertas { get; private set; } = true;

    protected PreferenciaUsuario()
    {
        // Requerido por EF Core
    }

    public PreferenciaUsuario(Guid id, Guid userId) : base(id)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("El UserId no puede ser vacío.", nameof(userId));
        }

        UserId = userId;
    }

    public void Actualizar(
        IEnumerable<string>? alergenos,
        IEnumerable<string>? ingredientes,
        bool mostrarAlertas)
    {
        AlergenosVigilados = Depurar(alergenos);
        IngredientesVigilados = Depurar(ingredientes);
        MostrarAlertas = mostrarAlertas;
    }

    private static List<string> Depurar(IEnumerable<string>? valores)
    {
        var resultado = new List<string>();
        var vistos = new HashSet<string>();

        foreach (var valor in valores ?? Enumerable.Empty<string>())
        {
            var limpio = valor?.Trim();
            if (string.IsNullOrEmpty(limpio))
            {
                continue;
            }

            Check.Length(limpio, nameof(valores), PreferenciaUsuarioConsts.MaxItemLength);

            var clave = TextoNormalizador.Normalizar(limpio);
            if (clave.Length == 0 || !vistos.Add(clave))
            {
                continue; // vacío tras normalizar o duplicado (ignorando mayúsculas/acentos)
            }

            resultado.Add(limpio);
        }

        if (resultado.Count > PreferenciaUsuarioConsts.MaxItems)
        {
            throw new BusinessException("SmartPantry:Preferencias:LimiteExcedido")
                .WithData("Max", PreferenciaUsuarioConsts.MaxItems);
        }

        return resultado;
    }
}