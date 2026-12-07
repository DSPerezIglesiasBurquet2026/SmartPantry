# Decisiones de Diseño e Implementación — SmartPantry


Documento técnico consolidado del Trabajo Práctico Final **Despensa Inteligente y Perfil Nutricional** (UTN FRCU · Desarrollo de Software · 2026).


---


## 1. Arquitectura en Capas (ABP) y DDD Táctico


La solución mantiene el monolito en capas de ABP (`Domain.Shared`, `Domain`, `Application.Contracts`, `Application`, `EntityFrameworkCore`, `HttpApi`, `HttpApi.Host`) junto con el cliente SPA en `angular/`.


- **Separación de responsabilidades:**
  - **Domain:** Concentra las invariantes y reglas de negocio puras sin dependencias hacia HTTP, Angular ni EF Core (`Producto`, `ItemDespensa`, `AdvertenciaVencimiento`, `PreferenciaUsuario`, `RegistroLlamadaExterna`, `ProcesadorVencimientosManager`, `ComparadorPreferenciasDomainService`, `TextoNormalizador`).
  - **Application / Contracts:** Expone los contratos DTO y los `AppService` que autorizan mediante `[Authorize]`, obtienen la identidad del usuario autenticado con `ICurrentUser` y coordinan repositorios y servicios de dominio.
  - **EntityFrameworkCore:** Configura mapeos Fluent API, conversiones, claves foráneas, índices únicos y 9 migraciones versionadas para SQL Server.
  - **HttpApi.Host:** Compone la exposición REST, OpenIddict, Swagger, el cliente HTTP hacia Open Food Facts (`IHttpClientFactory`) y la infraestructura de telemetría.


---


## 2. Decisiones sobre Modelo de Dominio y Persistencia


### 2.1. Agregados Independientes y Consistencia
Se modelaron Aggregate Roots separados por ciclo de vida y frontera transaccional:
- **`Producto`:** Catálogo interno reutilizable entre usuarios; cuando el catálogo externo informa `CodigoBarras`, este identifica al producto de forma única (si falta, se conserva como `null` sin inventar un código ficticio).
- **`ItemDespensa`:** Recurso privado perteneciente a un `PropietarioId` (`Guid`), referenciando a `Producto` por clave foránea y permitiendo atributos opcionales (`Cantidad`, `Unidad`, `FechaVencimiento`, `Nota`).
- **`AdvertenciaVencimiento`:** Entidad gestionada de forma idempotente por el procesador periódico de vencimientos, vinculada a `ItemDespensa` mediante índice único compuesto `(ItemDespensaId, Tipo)`.
- **`PreferenciaUsuario`:** Agregado 1:1 por usuario (`UserId` único), almacenando `AlergenosVigilados` e `IngredientesVigilados` como JSON serializado mediante `ValueConverter` y `ValueComparer` en EF Core, evitando tablas auxiliares innecesarias mientras se preserva limpieza, deduplicación y límites (`MaxItems = 50`, `MaxItemLength = 100`) dentro del dominio.
- **`RegistroLlamadaExterna`:** Entidad de auditoría/métricas de solo creación (`CreationAuditedEntity<Guid>`) indexada por `FechaUtc` para consultas de rango temporal.


### 2.2. Unicidad de Código de Barras (RF-08)
La protección contra duplicados aplica cuando el código de barras está informado y se resuelve en **dos niveles**:
1. **Nivel Aplicación (`ProductoAppService.ValidarCodigoBarrasUnicoAsync`):** Si `CodigoBarras` no es `null`, verifica existencia previa antes de insertar o actualizar (aplicando `Trim()` en el dominio) y lanza `BusinessException(ProductoConsts.ErrorCodigoBarrasDuplicado)`. Cuando falta código (`null`), se omite la comparación para no fusionar productos distintos.
2. **Nivel Base de Datos (`SmartPantryDbContext`):** Índice único filtrado (`HasIndex(x => x.CodigoBarras).IsUnique().HasFilter("[CodigoBarras] IS NOT NULL")`) como red de seguridad ante concurrencia o inserciones directas por repositorio, permitiendo coexistir múltiples productos sin código.


### 2.3. Ítems Consumidos como Historial (RN-6)
En lugar de eliminar físicamente los ítems consumidos:
- `ItemDespensa.MarcarComoConsumido()` cambia el estado explícito `Consumido = true`.
- En la interfaz Angular (`PantryComponent`), los ítems consumidos permanecen visibles como historial (estilo tachado, badge "Consumido" y bloqueo de edición/consumo), reservando la eliminación (`DeleteAsync`) como acción explícita del usuario.


---


## 3. Seguridad, Aislamiento de Datos y Prevención de Enumeración (RN-3)


- **Identidad desde el servidor:** Ningún endpoint privado confía en un `UserId` enviado desde el cliente. Tanto `ItemDespensaAppService` como `PreferenciaUsuarioAppService` obtienen la identidad mediante `CurrentUser.GetId()`.
- **Política HTTP 404 anti-enumeración:** En `ItemDespensaAppService.GetOwnedItemAsync(Guid id)`, consultar, editar, consumir, anotar o eliminar un ítem perteneciente a otro usuario lanza `EntityNotFoundException` (`404 Not Found`), respondiendo de forma idéntica a un ID inexistente. Así se impide revelar la existencia de registros privados de terceros.
- **Notas privadas (RF-14):** `ItemDespensa.Nota` (opcional, máx. 500 caracteres) hereda exactamente el mismo filtro por `PropietarioId` tanto en listados como en mutaciones.
- **Autorización administrativa (RF-04, HU-05):** `MetricaIntegracionExternaAppService` exige el permiso `SmartPantry.Admin` (`[Authorize(SmartPantryPermissions.Admin)]`) y valida explícitamente `CurrentUser.IsInRole("admin")` en el backend, además de proteger la ruta en Angular con `adminGuard`.


---


## 4. Evaluación de Preferencias, Datos Incompletos y Ética Médica (RF-09, RF-12, RN-1, RN-2)


- **Regla reutilizable en dominio (`ComparadorPreferenciasDomainService`):**
  - Normaliza textos eliminando diacríticos y diferencias de mayúsculas/minúsculas (`TextoNormalizador`).
  - Si `MostrarAlertas == false`, retorna `EstadoVerificacionAlergenos.AlertasDesactivadas`.
  - **Criterio RN-2 (ausencia de datos no equivale a seguridad):** Si un producto no provee ingredientes ni alérgenos, el evaluador retorna `EstadoVerificacionAlergenos.NoVerificable` (*"Información insuficiente para verificar incompatibilidades"*), nunca `Seguro`.
  - Si se cuenta con datos y existe coincidencia con alérgenos o ingredientes vigilados, retorna `Incompatible` detallando las coincidencias.
- **Datos ausentes del proveedor externo (RF-09):** `OpenFoodFactsProductCatalogClient` conserva valores nulos sin inventar datos y descarta valores de Nutri-Score no válidos (`"unknown"`, `"not-applicable"`). En Angular (`CatalogComponent` y `PantryComponent`), toda propiedad faltante se comunica explícitamente como *"No especificado"* en cursiva.
- **Descargo médico y atribución (RN-1, RNF Ética):** Tanto el evaluador backend (`AdvertenciaConsts.Leyenda`) como las vistas Angular (`HomeComponent`, `CatalogComponent`, `PreferencesComponent`) exponen de forma visible que la información proviene de Open Food Facts y que no constituye diagnóstico ni consejo médico.


---


## 5. Worker Periódico de Vencimientos e Idempotencia (RF-13, RF-15)


- **Criterio temporal UTC:** `ProcesadorVencimientosManager` trabaja sobre fechas calendario UTC (`.Date`) con umbral inclusivo de **3 días** (`0 <= diasRestantes <= 3`), recibiendo `fechaActualUtc` por parámetro para permitir pruebas determinísticas con reloj controlado.
- **Idempotencia estructural y lógica:** El procesador busca si ya existe una `AdvertenciaVencimiento` para `(ItemDespensaId, TipoAdvertencia.VencimientoProximo)` (respaldado por índice único en SQL Server). Si corresponde, crea o actualiza/reactiva el mismo registro; si el ítem ya venció, fue consumido, no tiene fecha o se alejó del umbral, desactiva la advertencia existente (`Activa = false`) sin borrar historial ni duplicar filas en ejecuciones repetidas.
- **Aislamiento de fallos en ejecución periódica:** `VencimientosWorker` consulta los ítems con fecha o advertencia activa y procesa cada ítem dentro de su propia `UnitOfWork` (`requiresNew: true`), asegurando que un error en un registro no aborte ni revierta el procesamiento del resto.


---


## 6. Integración Externa Desacoplada y Observabilidad (HU-05, RN-5)


- **Desacople HTTP:** La capa de aplicación depende únicamente de `IExternalProductCatalogClient`. `OpenFoodFactsProductCatalogClient` utiliza `HttpClient` inyectado vía `AddHttpClient`, soportando tanto Product Opener API v3 (GET por código) como Search-a-licious (POST paginado con soporte polimórfico de campos como `brands`/`ingredients_text` en string o array).
- **Telemetría asíncrona no bloqueante:** `MetricsLoggingHttpMessageHandler` mide latencia y código HTTP de cada llamada externa y encola el evento en `IMetricsQueue` (`Channel<RegistroLlamadaExterna>`). `MetricsPersistenceBackgroundService` persiste las métricas de forma desacoplada para no penalizar los tiempos de respuesta al usuario.
- **Privacidad en logs/métricas (RN-5):** Solo se registran tipo de operación (`CodigoBarras` / `TextoLibre`), duración en ms, código HTTP, bandera de éxito y timestamp UTC; no se persisten payloads completos ni credenciales.


---


## 7. Decisiones de Interfaz Angular y Pruebas


- **Angular Signals y Zoneless:** En `PreferencesComponent` y `AdminMetricsComponent` se adoptó estado reactivo basado en `signal()` y `computed()`, evitando problemas de detección de cambios en entorno zoneless.
- **Proxies de ABP y estados UX:** Todas las vistas consumen proxies generados de ABP (`ProductoService`, `ItemDespensaService`, `PreferenciaUsuarioService`, `MetricaIntegracionExternaService`), manejando explícitamente los estados de carga, vacío, resultado y error con botón de reintento. En `PantryComponent` se utiliza `ListService` junto con `{ skipHandleError: true }` en el listado para evitar modales de error duplicados al existir un estado visual dedicado.
- **Limpieza de navegación:** En `route.provider.ts` se retiraron las entradas del tutorial (`Books` y `Authors`) del menú principal manteniendo sus rutas/clases base para no romper tests heredados del template ABP.
- **Estrategia de verificación:**
  - Tests unitarios y de integración en memoria (SQLite) sin dependencia de red ni Internet (`IExternalProductCatalogClient` mockeado).
  - Verificación de migraciones en **SQL Server LocalDB** ejecutando `SmartPantry.DbMigrator` sobre una base limpia desde la migración inicial hasta `20261207204414_Producto_CodigoBarras_Opcional`.
  - Control de cobertura con `CodeCoverage.runsettings` y `verificar-cobertura.ps1`, excluyendo DTOs, migraciones, módulos de arranque y seeders.
