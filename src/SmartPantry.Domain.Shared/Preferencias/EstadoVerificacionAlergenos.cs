namespace SmartPantry.Preferencias;

public enum EstadoVerificacionAlergenos
{
	/// <summary>RN-2: faltan datos del producto. NUNCA equivale a "sin riesgo".</summary>
	NoVerificable = 0,

	/// <summary>Hay información y no se detectaron coincidencias con lo vigilado.</summary>
	Seguro = 1,

	/// <summary>Hay coincidencias con alérgenos/ingredientes vigilados.</summary>
	Incompatible = 2,

	/// <summary>El usuario apagó las advertencias (MostrarAlertas = false).</summary>
	AlertasDesactivadas = 3
}