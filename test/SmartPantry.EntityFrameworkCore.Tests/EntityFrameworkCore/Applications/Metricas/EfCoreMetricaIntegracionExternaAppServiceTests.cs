using SmartPantry.Application.Tests.Metricas;
using Xunit;

namespace SmartPantry.EntityFrameworkCore.Applications.Metricas;

[Collection(SmartPantryTestConsts.CollectionDefinitionName)]
public class EfCoreMetricaIntegracionExternaAppServiceTests
    : MetricaIntegracionExternaAppServiceTests<SmartPantryEntityFrameworkCoreTestModule>
{
}