// Versión concreta (SQLite en memoria). Copiá el estilo de tus EfCoreAuthorAppService_Tests / EfCoreBookAppService_Tests:
// si ahí el [Collection] o el namespace del módulo difieren, usá los mismos.
using SmartPantry.Preferencias;
using Xunit;

namespace SmartPantry.EntityFrameworkCore.Preferencias;

[Collection(SmartPantryTestConsts.CollectionDefinitionName)]
public class EfCoreRF12_AdvertenciaPreferencias_Tests
    : RF12_AdvertenciaPreferencias_Tests<SmartPantryEntityFrameworkCoreTestModule>
{
}