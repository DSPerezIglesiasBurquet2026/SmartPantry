namespace SmartPantry.Preferencias;

public static class PreferenciaUsuarioConsts
{
	public const int MaxItems = 50;
	public const int MaxItemLength = 100;
}

public static class AdvertenciaConsts
{
	// RN-1
	public const string Leyenda =
		"Aviso: Esta advertencia es solo informativa y no reemplaza el criterio médico.";

	// RN-2
	public const string MensajeNoVerificable =
		"Información nutricional incompleta: no es posible verificar alérgenos.";

	public const string MensajeSeguro =
		"No se detectaron coincidencias con tus preferencias según la información disponible.";

	public const string MensajeAlertasDesactivadas =
		"Las advertencias están desactivadas en tus preferencias.";

	public const string PrefijoIncompatible =
		"Se detectaron coincidencias con tus preferencias: ";
}