using System.Collections.Generic;

namespace SmartPantry.Preferencias;

public class PreferenciaUsuarioDto
{
    public List<string> AlergenosVigilados { get; set; } = new();

    public List<string> IngredientesVigilados { get; set; } = new();

    public bool MostrarAlertas { get; set; }
}

public class UpdatePreferenciaUsuarioDto
{
    public List<string> AlergenosVigilados { get; set; } = new();

    public List<string> IngredientesVigilados { get; set; } = new();

    public bool MostrarAlertas { get; set; } = true;
}

public class EvaluacionAdvertenciaProductoDto
{
    public EstadoVerificacionAlergenos Estado { get; set; }

    public string Mensaje { get; set; } = string.Empty;

    public List<string> Coincidencias { get; set; } = new();

    /// <summary>RN-1</summary>
    public string Leyenda { get; set; } = AdvertenciaConsts.Leyenda;

    public bool GeneraAdvertencia { get; set; }
}