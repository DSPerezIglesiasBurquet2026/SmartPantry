using System.Threading.Tasks;
using Volo.Abp.Application.Services;

namespace SmartPantry.Preferencias;

public interface IPreferenciaUsuarioAppService : IApplicationService
{
    Task<PreferenciaUsuarioDto> GetMiPreferenciaAsync();

    Task<PreferenciaUsuarioDto> UpdateMiPreferenciaAsync(UpdatePreferenciaUsuarioDto input);
}