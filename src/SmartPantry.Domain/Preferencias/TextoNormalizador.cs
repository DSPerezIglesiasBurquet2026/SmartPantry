using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace SmartPantry.Preferencias;

/// <summary>
/// Normaliza texto para comparar: minúsculas, sin acentos y sin prefijo de idioma
/// de Open Food Facts (ej. "en:gluten" -> "gluten", "en:palm-oil" -> "palm oil").
/// </summary>
public static class TextoNormalizador
{
	private static readonly Regex PrefijoIdioma = new(@"^[a-z]{2,3}:", RegexOptions.Compiled);

	public static string Normalizar(string? texto)
	{
		if (string.IsNullOrWhiteSpace(texto))
		{
			return string.Empty;
		}

		var minusculas = texto.Trim().ToLowerInvariant();
		minusculas = PrefijoIdioma.Replace(minusculas, string.Empty).Replace('-', ' ');

		var descompuesto = minusculas.Normalize(NormalizationForm.FormD);
		var sb = new StringBuilder(descompuesto.Length);
		foreach (var c in descompuesto)
		{
			if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
			{
				sb.Append(c);
			}
		}

		return sb.ToString().Normalize(NormalizationForm.FormC).Trim();
	}
}