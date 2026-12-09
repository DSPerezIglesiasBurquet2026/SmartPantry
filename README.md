# SmartPantry — Despensa Inteligente y Perfil Nutricional

Repositorio del Trabajo Práctico Integrador de **Desarrollo de Software (UTN FRCU · 2026)**.

Aplicación web desarrollada sobre **ABP Framework (Application Layered)** con backend en **ASP.NET Core (.NET 10)**, **Entity Framework Core**, **SQL Server**, frontend en **Angular 22** e integración desacoplada con **Open Food Facts** (Product Opener API v3 + Search-a-licious).

> **Aviso de alcance y ética:** La información nutricional, de ingredientes y alérgenos proviene de fuentes externas públicas (Open Food Facts). Esta aplicación es estrictamente informativa y **no brinda diagnóstico ni indicación médica**.

---

## Integrantes

- **Manuel Perez** — `manuelperezseg`
- **Ignacio Iglesias** — `puma189`
- **Genaro Burquet** — `genaburquet`

---

## Cómo ejecutar el proyecto localmente

### Requisitos previos

- **.NET SDK 10.0** o superior (verificado con .NET SDK 10 / 11 apuntando a `net10.0`)
- **Visual Studio 2022 / 2026** (carga de trabajo *Desarrollo de ASP.NET y web*) o CLI de `dotnet`
- **Node.js 24 LTS** (24.15.0 o superior)
- **Yarn 1.22.x**
- **SQL Server** (Developer, Express o **SQL Server LocalDB** instalado con Visual Studio)
- **Git**

### Configuración local, secretos y variables

La cadena de conexión `ConnectionStrings:Default` apunta por defecto a LocalDB con autenticación integrada de Windows (sin credenciales hardcodeadas) en:

- [`src/SmartPantry.DbMigrator/appsettings.json`](src/SmartPantry.DbMigrator/appsettings.json)
- [`src/SmartPantry.HttpApi.Host/appsettings.json`](src/SmartPantry.HttpApi.Host/appsettings.json)

```json
{
  "ConnectionStrings": {
    "Default": "Server=(LocalDb)\\MSSQLLocalDB;Database=SmartPantry;Trusted_Connection=True;TrustServerCertificate=true"
  }
}
```

> Si se utiliza una instancia SQL Server con usuario/contraseña o un servidor remoto, **no versionar secretos**: configurarlos mediante **User Secrets** o la variable de entorno `ConnectionStrings__Default`.

#### Secretos (`AuthServer:CertificatePassPhrase` y `StringEncryption:DefaultPassPhrase`)

Los valores sensibles (`AuthServer:CertificatePassPhrase` y `StringEncryption:DefaultPassPhrase`) **no están versionados** en `src/SmartPantry.HttpApi.Host/appsettings.json`. En desarrollo local se configuran mediante **User Secrets** en `src/SmartPantry.HttpApi.Host`:

```bash
dotnet user-secrets set "AuthServer:CertificatePassPhrase" "<tu-passphrase>" --project src/SmartPantry.HttpApi.Host
dotnet user-secrets set "StringEncryption:DefaultPassPhrase" "<tu-passphrase>" --project src/SmartPantry.HttpApi.Host
```

Para entornos distintos de desarrollo local (o en contenedores / CI / producción), configurarlos mediante variables de entorno:

```bash
AuthServer__CertificatePassPhrase="<tu-passphrase>"
StringEncryption__DefaultPassPhrase="<tu-passphrase>"
```

*(En entornos fuera de `Development`, si se utiliza `openiddict.pfx`, `AuthServer:CertificatePassPhrase` es obligatorio y la aplicación falla de forma explícita si no está definida).*

#### Variables de configuración relevantes (`appsettings.json`)

| Archivo | Clave | Valor por defecto | Propósito |
|---|---|---|---|
| `HttpApi.Host` / `DbMigrator` | `ConnectionStrings:Default` | `Server=(LocalDb)\MSSQLLocalDB;Database=SmartPantry;...` | Conexión a SQL Server |
| `HttpApi.Host` | `App:SelfUrl` | `https://localhost:44352` | URL base del backend / AuthServer |
| `HttpApi.Host` | `App:AngularUrl` | `http://localhost:4200` | URL base de la SPA Angular |
| `HttpApi.Host` | `App:CorsOrigins` | `http://localhost:4200` | Orígenes CORS habilitados |
| `HttpApi.Host` | `AuthServer:CertificatePassPhrase` | *(User Secrets / Env)* | Clave del certificado de firma/cifrado OpenIddict fuera de `Development` |
| `HttpApi.Host` | `StringEncryption:DefaultPassPhrase` | *(User Secrets / Env)* | Frase secreta para cifrado de cadenas (`AbpStringEncryptionOptions`) |
| `HttpApi.Host` | `OpenFoodFacts:SearchaliciousUrl` *(opcional)* | `[https://search.openfoodfacts.org/search](https://search.openfoodfacts.org/search)` | Endpoint configurable para búsqueda por texto |
| `angular/src/environments/environment.ts` | `apis.default.url` | `https://localhost:44352` | URL de la API consumida por Angular |

### Puesta en marcha paso a paso

1. **Instalar dependencias del frontend:**
   ```bash
   cd angular
   yarn install --frozen-lockfile
   cd ..
   ```
   *(Si `abp install-libs` falla desde ABP Studio, correr `yarn install` manualmente dentro de `angular/`).*

2. **Restaurar y compilar el backend:**
   ```bash
   dotnet restore ./SmartPantry.slnx
   dotnet build ./SmartPantry.slnx --configuration Release --no-restore
   ```

3. **Aplicar migraciones y sembrar datos iniciales (`DbMigrator`):**
   ```bash
   dotnet run --project ./src/SmartPantry.DbMigrator --configuration Release
   ```
   Esto crea la base de datos en SQL Server, aplica las migraciones acumuladas y siembra el usuario administrador de ABP junto con los datos iniciales de prueba de despensa (`DespensaDataSeedContributor`).

4. **Levantar la API backend (`HttpApi.Host`):**
   ```bash
   dotnet run --project ./src/SmartPantry.HttpApi.Host
   ```

5. **Levantar la aplicación Angular (en otra terminal):**
   ```bash
   cd angular
   yarn start
   ```

6. **URLs locales:**
   - **Frontend Angular:** `http://localhost:4200`
   - **API Backend & Swagger:** `https://localhost:44352` (`https://localhost:44352/swagger`)

---

## Usuarios y credenciales de prueba

| Rol | Usuario / Email | Contraseña | Capacidades |
|---|---|---|---|
| **Administrador** (sembrado por `DbMigrator`) | `admin` / `admin@abp.io` | `1q2w3E*` | Acceso completo, gestión de usuarios/roles ABP (`/identity/users`) y panel de métricas externas (`/admin/metrics`). |
| **Usuario estándar** | Registrable desde la UI (`/account/register`) o creado por `admin` | Definida al crear/registrar | Acceso a Mi Despensa (`/pantry`), Catálogo (`/catalog`), Preferencias (`/preferences`), notas privadas y advertencias propias. |

---

## Verificación, pruebas y cobertura

### Backend (.NET)

- **Compilación y suite completa (Unitarias + Integración EF Core + Host):**
  ```bash
  dotnet build ./SmartPantry.slnx --configuration Release
  dotnet test ./SmartPantry.slnx --configuration Release --no-build
  ```
- **Medición de cobertura consolidada (`CodeCoverage.runsettings`, umbral exigido >= 70%):**
  ```powershell
  .\verificar-cobertura.ps1
  ```
  O manualmente con el recolector oficial:
  ```powershell
  dotnet test ./SmartPantry.slnx --configuration Release --settings CodeCoverage.runsettings --collect:"Code Coverage;Format=Cobertura"
  ```

#### Resultados verificados (última ejecución en rama de entrega)

- **Tests Backend:** `113/113` aprobados (`0` fallidos):
  - `SmartPantry.Domain.Tests`: `15/15`
  - `SmartPantry.HttpApi.Host.Tests`: `18/18`
  - `SmartPantry.Application.Tests`: `33/33`
  - `SmartPantry.EntityFrameworkCore.Tests`: `47/47`
- **Cobertura de líneas consolidada (`CodeCoverage.runsettings`):**
  - `SmartPantry.Domain`: `205 / 205` (**100%**)
  - `SmartPantry.Application`: `360 / 498` (**72,29%**)
  - **TOTAL consolidado:** `565 / 703` (**80,37%** — supera el mínimo de 70%)

### Frontend (Angular + Vitest)

```bash
cd angular
yarn build
yarn test --watch=false
```

- **Build Angular (`yarn build`):** Exitoso (`0` errores).
- **Tests Unitarios (`yarn test --watch=false`):** `6` archivos de prueba, `59/59` tests aprobados.

---

## Evidencia de integración externa (Open Food Facts)

La dependencia externa está encapsulada detrás de `IExternalProductCatalogClient` (`SmartPantry.Application`) e implementada en `OpenFoodFactsProductCatalogClient` (`SmartPantry.HttpApi.Host`) mediante `IHttpClientFactory`:

1. **Consulta por código de barras (RF-05):**
   - `GET [https://world.openfoodfacts.org/product/](https://world.openfoodfacts.org/product/){barcode}.json?fields=code,product_name,brands,image_url,categories_tags,ingredients_text,allergens_tags,nutriscore_grade,nova_group`
   - Expuesta vía `GET /api/app/producto/buscar-por-codigo`.
2. **Búsqueda por texto libre (RF-06):**
   - `POST [https://search.openfoodfacts.org/search](https://search.openfoodfacts.org/search)` con paginación (`page`, `page_size`), idiomas (`es`, `en`) y proyección explícita de campos.
   - Expuesta vía `POST /api/app/producto/buscar-por-texto` (AppService autenticado).
3. **Configuración de cliente HTTP y resiliencia:**
   - Timeout configurado en `10s` y cabecera `User-Agent` identificable: `SmartPantryUTNFRCU - C# - Version 1.0 - contacto@smartpantry.utn.edu.ar`.
   - Manejo diferenciado de respuestas: `404` (`NoEncontrado` / página vacía), `429` (`LimiteSolicitudes`) y `5xx` / timeout / red caída (`ServicioNoDisponible`).
   - Preservación de datos faltantes (RF-09): propiedades ausentes o grados `unknown`/`not-applicable` se conservan como `null` y en Angular se muestran como *"No especificado"*.
4. **Observabilidad y métricas sin datos sensibles (HU-05, RN-5):**
   - `MetricsLoggingHttpMessageHandler` intercepta cada llamada externa, mide su latencia con `Stopwatch` y encola un `RegistroLlamadaExterna` hacia `MetricsPersistenceBackgroundService` (vía `Channel<T>`), guardando exclusivamente tipo de operación, duración en ms, código HTTP, éxito y fecha UTC, sin persistir tokens ni payloads completos.
   - El administrador consulta los agregados mediante `GET /api/app/metrica-integracion-externa/resumen` (protegido por `[Authorize(SmartPantryPermissions.Admin)]` y rol `admin`).

---

## Estructura de la solución y documentación adicional

- `src/SmartPantry.Domain`: Entidades y agregados (`Producto`, `ItemDespensa`, `AdvertenciaVencimiento`, `PreferenciaUsuario`, `RegistroLlamadaExterna`), servicios de dominio (`ProcesadorVencimientosManager`, `ComparadorPreferenciasDomainService`) y seeders.
- `src/SmartPantry.Application` y `Application.Contracts`: Casos de uso (`ProductoAppService`, `ItemDespensaAppService`, `PreferenciaUsuarioAppService`, `MetricaIntegracionExternaAppService`), `VencimientosWorker`, contratos e interfaces externas.
- `src/SmartPantry.EntityFrameworkCore`: `SmartPantryDbContext`, configuraciones Fluent API, índices únicos y migraciones EF Core versionadas.
- `src/SmartPantry.HttpApi.Host`: Exposición HTTP/Swagger/OpenIddict, `OpenFoodFactsProductCatalogClient`, telemetría HTTP y worker en segundo plano.
- `src/SmartPantry.DbMigrator`: Consola de migraciones y seed inicial para SQL Server.
- `angular`: SPA Angular con las vistas `/`, `/pantry`, `/catalog`, `/preferences` y `/admin/metrics` consumiendo proxies generados de ABP.
- `test/`: Suites `Domain.Tests`, `Application.Tests`, `EntityFrameworkCore.Tests`, `HttpApi.Host.Tests` y `TestBase`.
- **Documentación técnica del equipo:**
  - [Decisiones de Diseño y Arquitectura](docs/DECISIONES_DE_DISENO.md)
  - [Convenciones y Contratos de API](docs/CONVENCIONES_Y_CONTRATOS.md)
  - [Guía de Contribución y Ramas](CONTRIBUTING.md)