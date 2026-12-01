using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace SmartPantry.Preferencias;

[Authorize]
public class PreferenciaUsuarioAppService : SmartPantryAppService, IPreferenciaUsuarioAppService
{
    private readonly IRepository<PreferenciaUsuario, Guid> _repositorio;

    public PreferenciaUsuarioAppService(IRepository<PreferenciaUsuario, Guid> repositorio)
    {
        _repositorio = repositorio;
    }

    public virtual async Task<PreferenciaUsuarioDto> GetMiPreferenciaAsync()
    {
        var preferencia = await ObtenerOInicializarAsync();
        return Mapear(preferencia);
    }

    public virtual async Task<PreferenciaUsuarioDto> UpdateMiPreferenciaAsync(UpdatePreferenciaUsuarioDto input)
    {
        var preferencia = await ObtenerOInicializarAsync();

        preferencia.Actualizar(input.AlergenosVigilados, input.IngredientesVigilados, input.MostrarAlertas);
        await _repositorio.UpdateAsync(preferencia, autoSave: true);

        return Mapear(preferencia);
    }

    private async Task<PreferenciaUsuario> ObtenerOInicializarAsync()
    {
        var userId = CurrentUser.GetId();

        var preferencia = await _repositorio.FindAsync(x => x.UserId == userId);
        if (preferencia != null)
        {
            return preferencia;
        }

        return await _repositorio.InsertAsync(
            new PreferenciaUsuario(GuidGenerator.Create(), userId),
            autoSave: true);
    }

    private static PreferenciaUsuarioDto Mapear(PreferenciaUsuario p) => new()
    {
        AlergenosVigilados = new(p.AlergenosVigilados),
        IngredientesVigilados = new(p.IngredientesVigilados),
        MostrarAlertas = p.MostrarAlertas
    };
}