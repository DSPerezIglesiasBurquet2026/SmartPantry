// este archivo es SmartPantry\src\SmartPantry.Application\Productos\ProductoAppService.cs
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Logging;
using SmartPantry.ClientesExternos;
using SmartPantry.Permissions;
using SmartPantry.Preferencias;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;

namespace SmartPantry.Productos;

//[AllowAnonymous] reemplazo por authorize para que solo usuarios autenticados puedan acceder a los endpoints de productos
[Authorize]
public class ProductoAppService : SmartPantryAppService, IProductoAppService
{
    private const string MensajeLimiteSolicitudes =
        "Se ha alcanzado el límite de solicitudes a Open Food Facts. Intente más tarde.";
    private const string MensajeServicioNoDisponible =
        "Ocurrió un error al comunicarse con el servicio externo de productos.";
    private const string MensajeAdvertenciaNoDisponible =
        "No fue posible evaluar las advertencias de este producto en este momento.";

    private readonly IRepository<Producto, Guid> _productoRepository;
    private readonly IExternalProductCatalogClient _externalCatalogClient;
    private readonly ILogger<ProductoAppService> _logger;
    private readonly IAdvertenciaProductoEvaluador _advertenciaEvaluador;

    private readonly ProductoToProductoDtoMapper _mapper = new();

    public ProductoAppService(
        IRepository<Producto, Guid> productoRepository,
        IExternalProductCatalogClient externalCatalogClient,
        ILogger<ProductoAppService> logger,
        IAdvertenciaProductoEvaluador advertenciaEvaluador)
    {
        _productoRepository = productoRepository;
        _externalCatalogClient = externalCatalogClient;
        _logger = logger;
        _advertenciaEvaluador = advertenciaEvaluador;
    }

    public async Task<ResultadoBusquedaProductoDto> GetBuscarPorCodigoAsync(BuscarProductoPorCodigoInputDto input)
    {
        try
        {
            var externalProduct = await _externalCatalogClient.GetByBarcodeAsync(input.Barcode);

            if (externalProduct == null)
            {
                return new ResultadoBusquedaProductoDto
                {
                    Barcode = input.Barcode,
                    Estado = EstadoBusquedaProducto.NoEncontrado,
                    MensajeError = "Producto no encontrado en el catálogo externo."
                };
            }

            var resultado = MapearResultado(externalProduct);
            await AgregarAdvertenciaAsync(resultado);
            return resultado;
        }
        catch (HttpRequestException ex) when (ex.StatusCode == (HttpStatusCode)429)
        {
            _logger.LogWarning(ex, "Límite de solicitudes de Open Food Facts alcanzado");
            return new ResultadoBusquedaProductoDto
            {
                Barcode = input.Barcode,
                Estado = EstadoBusquedaProducto.LimiteSolicitudes,
                MensajeError = MensajeLimiteSolicitudes
            };
        }
        catch (Exception ex)
        {
            // 5xx, red caída, timeout, etc.
            _logger.LogError(ex, "Error consultando Open Food Facts");
            return new ResultadoBusquedaProductoDto
            {
                Barcode = input.Barcode,
                Estado = EstadoBusquedaProducto.ServicioNoDisponible,
                MensajeError = MensajeServicioNoDisponible
            };
        }
    }

    public async Task<PagedResultDto<ResultadoBusquedaProductoDto>> BuscarPorTextoAsync(
        BuscarProductoPorTextoInputDto input)
    {
        try
        {
            var externos = await _externalCatalogClient.SearchByTextAsync(
                input.Texto.Trim(), input.SkipCount, input.MaxResultCount);

            var items = externos.Items.Select(MapearResultado).ToList();
            await AgregarAdvertenciasAsync(items);
            return new PagedResultDto<ResultadoBusquedaProductoDto>(externos.TotalCount, items);
        }
        catch (HttpRequestException ex) when (ex.StatusCode == (HttpStatusCode)429)
        {
            _logger.LogWarning(ex, "Límite de solicitudes de Search-a-licious alcanzado");
            return ResultadoDeEstado(EstadoBusquedaProducto.LimiteSolicitudes, MensajeLimiteSolicitudes);
        }
        catch (Exception ex)
        {
            // 5xx, red caída, timeout, JSON inesperado
            _logger.LogError(ex, "Error buscando productos por texto en Search-a-licious");
            return ResultadoDeEstado(EstadoBusquedaProducto.ServicioNoDisponible, MensajeServicioNoDisponible);
        }
    }

    public async Task<ProductoDto> CreateAsync(CreateProductoDto input)
    {
        var producto = new Producto(GuidGenerator.Create(), input.CodigoBarras, input.Nombre, input.Marca);
        await ValidarCodigoBarrasUnicoAsync(producto.CodigoBarras, producto.Id);

        await _productoRepository.InsertAsync(producto);
        return _mapper.Map(producto);
    }

    // RF-08: la unicidad aplica solo a códigos informados. Un producto sin código (null) no
    // puede considerarse duplicado de otro sin código: no hay identificador con qué compararlo.
    private async Task ValidarCodigoBarrasUnicoAsync(string? codigoBarras, Guid idActual)
    {
        if (codigoBarras == null)
        {
            return;
        }

        var existente = await _productoRepository.FindAsync(
            p => p.CodigoBarras == codigoBarras && p.Id != idActual);

        if (existente != null)
        {
            throw new BusinessException(ProductoConsts.ErrorCodigoBarrasDuplicado)
                .WithData("CodigoBarras", codigoBarras);
        }
    }

    public async Task<ProductoDto> GetAsync(Guid id)
    {
        var producto = await _productoRepository.GetAsync(id);
        return _mapper.Map(producto);
    }

    [Authorize(SmartPantryPermissions.Admin)]

    public async Task<ProductoDto> UpdateAsync(Guid id, CreateUpdateProductoDto input)

    {

        VerificarPermisoAdmin();

        var producto = await _productoRepository.GetAsync(id);
        producto.SetCodigoBarras(input.CodigoBarras);
        producto.SetNombre(input.Nombre);
        producto.SetMarca(input.Marca);

        await ValidarCodigoBarrasUnicoAsync(producto.CodigoBarras, producto.Id);

        await _productoRepository.UpdateAsync(producto);
        return _mapper.Map(producto);
    }

    [Authorize(SmartPantryPermissions.Admin)]

    public async Task DeleteAsync(Guid id)

    {

        VerificarPermisoAdmin();

        await _productoRepository.DeleteAsync(id);
    }

    private void VerificarPermisoAdmin()
    {
        if (!CurrentUser.IsInRole("admin"))
        {
            throw new AbpAuthorizationException("Acceso denegado: se requiere permiso de administrador.");
        }
    }

    public async Task<PagedResultDto<ProductoDto>> GetListAsync(PagedAndSortedResultRequestDto input)
    {
        var totalCount = await _productoRepository.GetCountAsync();
        var sorting = string.IsNullOrWhiteSpace(input.Sorting) ? nameof(Producto.Nombre) : input.Sorting;

        var productos = await _productoRepository.GetPagedListAsync(
            input.SkipCount,
            input.MaxResultCount,
            sorting
        );

        var dtos = _mapper.Map(productos);
        return new PagedResultDto<ProductoDto>(totalCount, dtos);
    }

    // RF-12: si falla la evaluación NO se informa ausencia de riesgo (RN-2): queda "no verificable".
    // Además un fallo acá no debe disfrazarse de "error del servicio externo".
    private async Task AgregarAdvertenciaAsync(ResultadoBusquedaProductoDto resultado)
    {
        try
        {
            resultado.Advertencia = await _advertenciaEvaluador.EvaluarAsync(
                resultado.Ingredientes, resultado.Alergenos);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error evaluando advertencias del producto {Barcode}", resultado.Barcode);
            resultado.Advertencia = AdvertenciaNoDisponible();
        }
    }

    private async Task AgregarAdvertenciasAsync(List<ResultadoBusquedaProductoDto> items)
    {
        if (items.Count == 0)
        {
            return;
        }

        try
        {
            var evaluaciones = await _advertenciaEvaluador.EvaluarVariosAsync(
                items.Select(i => (Ingredientes: (List<string>?)i.Ingredientes, Alergenos: (List<string>?)i.Alergenos)).ToList());

            for (var i = 0; i < items.Count; i++)
            {
                items[i].Advertencia = evaluaciones[i];
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error evaluando advertencias de la búsqueda por texto");
            foreach (var item in items)
            {
                item.Advertencia = AdvertenciaNoDisponible();
            }
        }
    }

    private static EvaluacionAdvertenciaProductoDto AdvertenciaNoDisponible() => new()
    {
        Estado = EstadoVerificacionAlergenos.NoVerificable,
        Mensaje = MensajeAdvertenciaNoDisponible,
        Coincidencias = new List<string>(),
        Leyenda = AdvertenciaConsts.Leyenda,
        GeneraAdvertencia = true
    };

    private static ResultadoBusquedaProductoDto MapearResultado(ExternalProductDto p) => new()
    {
        Barcode = p.Barcode,
        Nombre = p.Name,
        Marca = p.Brand,
        ImagenUrl = p.ImageUrl,
        Categorias = p.Categories ?? new List<string>(),
        Ingredientes = !string.IsNullOrWhiteSpace(p.Ingredients)
            ? new List<string> { p.Ingredients }
            : new List<string>(),
        Alergenos = p.Allergens ?? new List<string>(),
        NutriScore = p.NutriScore,
        NovaGroup = p.NovaGroup,
        Estado = EstadoBusquedaProducto.Encontrado
    };

    // La búsqueda devuelve una página; para informar un estado de error se usa un único ítem con total 0
    private static PagedResultDto<ResultadoBusquedaProductoDto> ResultadoDeEstado(
        EstadoBusquedaProducto estado, string mensaje) =>
        new(0, new List<ResultadoBusquedaProductoDto>
        {
            new() { Estado = estado, MensajeError = mensaje }
        });
}