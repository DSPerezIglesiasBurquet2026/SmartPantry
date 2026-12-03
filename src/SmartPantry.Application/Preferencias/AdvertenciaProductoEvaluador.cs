// (REEMPLAZA a 12_Application_AdvertenciaProductoEvaluador.cs: se agregó EvaluarVariosAsync)
// Une preferencias persistidas + servicio de dominio. Lo consume ProductoAppService.
// Es solo lectura: si el usuario no tiene fila de preferencias NO inserta nada al consultar.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace SmartPantry.Preferencias;

public interface IAdvertenciaProductoEvaluador
{
	Task<EvaluacionAdvertenciaProductoDto> EvaluarAsync(
		List<string>? ingredientesProducto,
		List<string>? alergenosProducto);

	/// <summary>
	/// Evalúa varios productos leyendo las preferencias del usuario UNA sola vez
	/// (para la búsqueda por texto). Devuelve un resultado por producto, en el mismo orden.
	/// </summary>
	Task<List<EvaluacionAdvertenciaProductoDto>> EvaluarVariosAsync(
		IReadOnlyList<(List<string>? Ingredientes, List<string>? Alergenos)> productos);
}

public class AdvertenciaProductoEvaluador : IAdvertenciaProductoEvaluador, ITransientDependency
{
	private readonly IRepository<PreferenciaUsuario, Guid> _repositorio;
	private readonly IComparadorPreferenciasDomainService _comparador;
	private readonly ICurrentUser _currentUser;

	public AdvertenciaProductoEvaluador(
		IRepository<PreferenciaUsuario, Guid> repositorio,
		IComparadorPreferenciasDomainService comparador,
		ICurrentUser currentUser)
	{
		_repositorio = repositorio;
		_comparador = comparador;
		_currentUser = currentUser;
	}

	public async Task<EvaluacionAdvertenciaProductoDto> EvaluarAsync(
		List<string>? ingredientesProducto,
		List<string>? alergenosProducto)
	{
		var preferencias = await ObtenerPreferenciasAsync();
		return Evaluar(ingredientesProducto, alergenosProducto, preferencias);
	}

	public async Task<List<EvaluacionAdvertenciaProductoDto>> EvaluarVariosAsync(
		IReadOnlyList<(List<string>? Ingredientes, List<string>? Alergenos)> productos)
	{
		var preferencias = await ObtenerPreferenciasAsync();

		return productos
			.Select(p => Evaluar(p.Ingredientes, p.Alergenos, preferencias))
			.ToList();
	}

	private EvaluacionAdvertenciaProductoDto Evaluar(
		List<string>? ingredientes,
		List<string>? alergenos,
		PreferenciaUsuario preferencias)
	{
		var resultado = _comparador.EvaluarCompatibilidad(ingredientes, alergenos, preferencias);

		return new EvaluacionAdvertenciaProductoDto
		{
			Estado = resultado.Estado,
			Mensaje = resultado.Mensaje,
			Coincidencias = resultado.Coincidencias.ToList(),
			Leyenda = resultado.Leyenda,
			GeneraAdvertencia = resultado.GeneraAdvertencia
		};
	}

	private async Task<PreferenciaUsuario> ObtenerPreferenciasAsync()
	{
		var userId = _currentUser.Id ?? Guid.Empty;

		if (userId != Guid.Empty)
		{
			var guardada = await _repositorio.FindAsync(x => x.UserId == userId);
			if (guardada != null)
			{
				return guardada;
			}
		}

		// Sin preferencias guardadas: valores por defecto en memoria (no se persiste).
		return new PreferenciaUsuario(Guid.NewGuid(), userId == Guid.Empty ? Guid.NewGuid() : userId);
	}
}