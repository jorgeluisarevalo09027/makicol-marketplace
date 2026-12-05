# 03 — Verificación técnica contra el backend

> Resultado de contrastar los apéndices técnicos de la propuesta contra el código real de
> `PROYECTO_MARKETPLACE_MAKICOL` (consulta del 26-oct-2026). Rige la regla 9 de `00-reglas-del-proceso.md`:
> todo detalle técnico es `espejo del backend hoy` o `estado objetivo` con su explicación.
>
> **Fuente del backend:** `Makicol.Domain/Entities/*.cs`, `Makicol.Infrastructure/Data/AppDbContext.cs`,
> `Makicol.Infrastructure/Data/StatusSeeder.cs`, `Makicol.WebApi/Controllers/*.cs`.

## Resumen

| Apéndice técnico | ¿Sincronizado hoy? | Acción |
|---|---|---|
| Diagrama ER — imagen `er-diagram-v7.puml` / SVG | **Sí** | Mantener. Ya se derivó de las entidades del backend. |
| Diagrama ER — fichas interactivas del componente `database-design` | **No** | Corregir: usan nombres del diseño v6 (`Mk*`, esquema `makicol`, "Feria Artesanal") que el backend no adoptó. |
| Estados del pedido | **Sí** (con un matiz) | Mantener; aclarar que son 5 estados, no 4. |
| Contrato de API | **Sí** | Mantener. La página apunta al Swagger real y sus reglas coinciden con el código. |
| Costos de infraestructura Azure | **Corregido** | Front Door (no usado) → Static Web Apps (front real). App Service, SQL y Blob confirmados. |

## 1. Modelo de datos (ER)

### 1.1 La imagen del diagrama v7 es `espejo del backend hoy`

El `er-diagram-v7.puml` coincide con las entidades reales. Entidades verificadas en el backend
(`Makicol.Domain/Entities` + `AppDbContext`):

**Identidad:** `User`, `RefreshToken`, `BuyerProfile`, `ArtisanProfile`, `SupportAgent`,
`ArtisanVerificationStatus`, `ArtisanVerificationStatusTransition`.
**Catálogo:** `Product`, `ProductImage`, `Review`, `WishlistItem`.
**Pedidos:** `Order`, `OrderItem`, `OrderStatus`, `OrderStatusTransition`, `InternationalShipment`,
`InternationalShipmentStatus`, `InternationalShipmentStatusTransition`.
**Soporte:** `SupportCase`, `SupportMessage`, `SupportCaseStatus`, `SupportCaseStatusTransition`, `FaqItem`.
**Contenido:** `Story`, `StoryImage`.
**Auditoría:** `ActivityLog`, `MonthlyMetric`.

Son **29 tablas** (23 entidades + tablas de estado/transición contadas aparte). Los nombres de tabla
reales **no llevan prefijo `Mk` ni esquema `makicol`**: son `User`, `Order`, `Product`, etc., en el esquema
`dbo` (ver `AppDbContext.OnModelCreating`, cada `e.ToTable("User")`, `e.ToTable("Order")`…).

### 1.2 Las fichas interactivas están desincronizadas (`contradicción`)

El componente `src/app/features/database-design/database-design.component.ts` describe las entidades con los
nombres del **diseño v6** (`MkUser`, `MkRefreshToken`, `MkOrder`, esquema `makicol`, coexistencia aislada con
"Feria Artesanal"). El propio changelog de la página ya advierte, en la nota v7, que el backend **no adoptó**
ese diseño. Resultado: la imagen (v7) y las fichas (v6) se contradicen en la misma página.

**Decisión de sincronía:** las fichas deben pasar a `espejo del backend hoy` (nombres sin `Mk`, esquema `dbo`,
sin "Feria Artesanal"). El relato de coexistencia con Feria es `estado objetivo` que no se cumplió; o se retira,
o se mueve a una nota histórica rotulada. **Acción para el paso 3 (rediseño de la web).**

### 1.3 Diferencias de detalle a reflejar (el backend tiene más de lo que el diagrama resalta)

| Campo / entidad | En el backend hoy | Nota |
|---|---|---|
| `ArtisanProfile.PaymentMethod` | **un solo** valor (`nvarchar(20)`, por defecto `nequi`) | Confirma O3c: hoy no hay lista de medios ni campo de modelo A/B. |
| `ArtisanProfile.Materials` | lista serializada como JSON | — |
| `ArtisanVerificationStatus.AllowsPublishing` | existe y es `true` solo en "Verificado" | La regla de publicar es dato, no nombre. |
| `Order.PaymentMethodPreference` | `nvarchar(20)`, **informativa** | Confirma O1/O2: el cobro se coordina fuera de la plataforma. |
| `Order.CheckoutGroupId` | agrupa los pedidos de un mismo carrito | Un pedido por artesano (D2). |
| `Product.Stock` | `int?` (null = bajo pedido / ilimitado) | — |
| `Product.IsActive` | booleano simple, excepción intencional al patrón `*Status` | — |
| `InternationalShipment` | existe como entidad **de solo lectura** | Confirma O9: no hay endpoints para crearlo ni avanzarlo. |
| `Story` / `StoryImage` | contenido editorial (JSON de bloques) | No aparece destacado en la narrativa de negocio; es real. |

## 2. Estados del pedido (`espejo del backend hoy`)

Fuente: `StatusSeeder.cs`. Estados reales de `OrderStatus`:

| Id | Nombre | Terminal | Transición permitida |
|---|---|---|---|
| 1 | Recibido | no | → En preparación (artesano); → Cancelado (comprador) |
| 2 | En preparación | no | → Enviado (artesano) |
| 3 | Enviado | no | → Entregado (comprador) |
| 4 | Entregado | **sí** | — |
| 5 | Cancelado | **sí** | — |

**Matiz a corregir en la web:** la ficha `MkOrderStatus` del componente dice "Recibido, En preparación,
Enviado, Entregado" (4 estados) y omite **Cancelado** (id 5). Son **5 estados**.

**Relación con la propuesta de pagos y envíos (O5, O12):** los estados nuevos propuestos (`Novedad`,
`Recaudado`, `Devolución`, `Devuelto`, `Liquidado`, `GuiaGenerada`) **no existen** en el backend. Son
`estado objetivo` y requieren `BR` + autorización. La web debe mostrarlos como propuesta, nunca como existentes.

Otros catálogos de estado verificados:
- `SupportCaseStatus`: Abierto, En proceso, Resuelto, Cerrado (+ reapertura Cerrado → Abierto).
- `ArtisanVerificationStatus`: Pendiente, Verificado, Rechazado.
- `InternationalShipmentStatus`: Preparación, Trámites de exportación, En tránsito, Aduana EE.UU., Entregado
  (catálogo presente; sin endpoints de uso).

## 3. Contrato de API (`espejo del backend hoy`)

Fuente: `Makicol.WebApi/Controllers/*.cs` y `Program.cs`. La página `api-contract` del prototipo **ya está
sincronizada**: no duplica el contrato, enlaza al Swagger real y declara reglas que el código cumple.

**Reglas de diseño verificadas:**
- Rutas bajo `/api/...` sin prefijo `makicol` (`[Route("api/orders")]`, `[Route("api/products")]`, `[Route("api/auth")]`).
- Listados paginados (`PagedResult<T>` con `page`/`pageSize`).
- Estados como objeto id + nombre, desde tablas de catálogo.
- Cinco roles: `buyer`, `artisan`, `support`, `auditor` y `content` (`Roles` en `Identity.cs`; `content` desde la feature 008, BR-17).
- Autenticación: JWT propio (emisor, audiencia, vigencia validados en `Program.cs`), rate limiting por IP en
  `login` y `refresh` (`auth-login`), CORS cerrado por defecto fuera de Development.

**Endpoints reales (muestra):**

| Recurso | Endpoints | Autorización |
|---|---|---|
| Auth | `POST /api/auth/register`, `/login`, `/refresh`, `/logout`; `GET/PUT /api/auth/me` | público / autenticado |
| Pedidos | `POST /api/orders`, `GET /api/orders`, `GET /api/orders/{id}`, `PATCH /api/orders/{id}/status` | buyer / según rol |
| Productos | `GET /api/products` (+ filtros, facets, categorías), `POST/PUT`, imágenes, reseñas | público / artisan / buyer |

**Coherente con la propuesta:** `POST /api/orders` recibe **una** preferencia de pago por carrito y crea un
pedido por artesano (confirma O1 y O3c). Cambiar a una preferencia por artesano sería `BR` + autorización.

## 4. Costos de infraestructura Azure (`espejo del backend hoy` + `estado objetivo`)

Fuente: `financial/cost-table/cost-table.component.ts` contra `Program.cs`.

Fuentes: `financial/cost-table/cost-table.component.ts`, `Program.cs`, `azure-pipelines.yml` (backend) y la
URL del demo del front (`azurestaticapps.net`).

**Infraestructura real (verificada 26-oct-2026):**

| Capa | Servicio real | Evidencia |
|---|---|---|
| Front | **Azure Static Web Apps** | el demo del front corre en `*.azurestaticapps.net` (hero de la propuesta) |
| Back | **Azure App Service** (.NET) | `Program.cs` usa `ForwardedHeaders` para el proxy de App Service; el pipeline publica un artefacto web .NET |
| Datos | Azure SQL Database | EF Core + Azure SQL |
| Archivos | Azure Blob Storage | `BlobFileStorage`, proveedor `AzureBlob` |

| Servicio en la tabla de costos | ¿Correcto? | Marca |
|---|---|---|
| Azure App Service | Sí (backend) | espejo del backend hoy |
| Azure SQL Database | Sí | espejo del backend hoy |
| Azure Blob Storage | Sí | espejo del backend hoy |
| ~~Azure Front Door~~ → **Azure Static Web Apps** | **Corregido** | espejo del backend hoy |

**Corrección aplicada:** la tabla listaba **Azure Front Door**, que no se usa. El front se sirve con **Azure
Static Web Apps**, que ya incluye SSL, CDN y distribución global (lo que Front Door aportaría). Se reemplazó en
`cost-table.component.ts` (Free hasta ~100 artesanos; Standard ~USD 9/mes al escalar).

La tabla sigue rotulada como "estimaciones propias sin cotización vigente; verificar en la calculadora de Azure".
No aparece ningún servicio de identidad gestionada (Auth0 / Entra); coherente con el JWT propio de hoy. Cuando
se decida la migración de autenticación (A8), su costo entra aquí como rubro nuevo.

## Hallazgos para el mapa de contenido

- La fila "Diagrama ER" de `01-mapa-de-contenido.md` pasa de `por verificar` a: **imagen** `espejo del backend
  hoy` (verificada); **fichas** `contradicción` (corregir en el paso 3).
- La fila "Estados del pedido" pasa a `espejo del backend hoy`, con la corrección de incluir "Cancelado".
- La fila "Contrato de API" pasa de `por verificar` a `verificado` / `espejo del backend hoy`.
- La fila "Costos de infraestructura Azure" pasa a `verificado`: App Service (back), Static Web Apps (front),
  Azure SQL y Blob. Se corrigió Front Door (no usado) por Static Web Apps.

## 5. Descubrimiento del catalogo (`estado objetivo`)

> Feature 007-descubrimiento-catalogo del front. Propuesta de backend registrada como BR-15 y BR-16 en
> `specs/contract/backend-change-requests.md` del front. **No existe en el servicio desplegado todavia**:
> a la fecha esta editado y compilado en una rama de feature, sin migrar la base de datos ni desplegar.
> Mientras no se despliegue y verifique, todo lo de esta seccion es `estado objetivo`.

### 5.1 Endpoints nuevos (BR-15)

Tres endpoints publicos bajo `/api/discovery`, cada uno con intencion de negocio propia, que alimentan las
tres secciones de la home del comprador (hoy esa home exprime el listado generico sin logica por seccion):

| Endpoint | Que devuelve | Personaliza |
|---|---|---|
| `GET /api/discovery/featured` | Curaduria global de piezas (mas vendidas + mejor valoradas) | No |
| `GET /api/discovery/artisans` | Artesanos por rating efectivo (umbral de confianza de 3 resenas) | No |
| `GET /api/discovery/for-you` | Piezas afines al comprador (wishlist + compras) o vista default | Si, con token |

Patron de diseno nuevo: **endpoints publicos con degradacion**. Con token de comprador valido, `for-you`
responde una vista personalizada; sin token o sin senal de afinidad, devuelve una vista default. Nunca
responden `401`. Hoy es `estado objetivo`; el estado final sera `espejo del backend hoy` cuando el
servicio los exponga y se verifiquen contra el Swagger.

### 5.2 Rating materializado e indices (BR-16)

Para que esas consultas sean rapidas e indexables, la propuesta materializa el rating y anade indices:

- `Product` gana `RatingAverage` y `RatingCount` (hoy el rating se calcula al vuelo en cada peticion).
- `ArtisanProfile` gana `RatingEffective` y `RatingCount`. Regla de cold-start (DISC-004): el artesano
  vale `5.0` mientras acumula menos de 3 resenas verificadas; al alcanzar 3, pasa al promedio real de las
  resenas de sus productos. Se apoya en el invariante ya existente de que una resena implica un pedido
  `Entregado` (`CreateReviewHandler`).
- Indices compuestos nuevos en `Product`: `(IsActive, SoldCount)`, `(IsActive, CreatedAt)` y
  `(IsActive, Category, SoldCount)`.
- Los valores materializados se recalculan al crear una resena, y la migracion incluye un backfill para los
  datos existentes. El seeder demo tambien recalcula tras sembrar resenas (quedan consistentes tras el deploy).

Hoy es `estado objetivo`. Al desplegar y verificar, el diagrama ER sube de version (v8) con los campos nuevos
y esta seccion pasa a `espejo del backend hoy`.

## 6. Notificaciones en la app y por correo (`estado objetivo`)

> Feature 010-notificaciones del front. Propuesta de backend registrada como BR-20 a BR-23 en
> `specs/contract/backend-change-requests.md` del front, en estado `propuesta`: **sin autorización de edición,
> compilación, migración ni despliegue**. Hoy el backend no tiene historial de avisos, tiempo real, correo
> transaccional ni servicios en segundo plano (verificado en código el 23-nov-2026). Todo lo de esta sección es
> `estado objetivo`.

### 6.1 Qué se propone (BR-20 a BR-23)

| BR | Qué cambia | Estado |
|---|---|---|
| BR-20 | Entidad `Notification` (destinatario, tipo, título, cuerpo, referencia, lectura, fecha) y endpoints bajo `/api/notifications`: listado paginado, contador de no leídas, marcar leída, marcar todas y eliminar. Limpieza diaria de las leídas (por defecto a los 90 días, configurable; **plazo por confirmar**) | propuesta |
| BR-21 | Generar una notificación por destinatario, y su correo pendiente, en la misma transacción del cambio de negocio (pedidos, soporte, verificación, reseñas, registro) | propuesta |
| BR-22 | Correo transaccional con Azure Communication Services Email: tabla de salida durable (`EmailOutbox`), envío en segundo plano con reintentos, plantillas en español y remitente configurable | propuesta |
| BR-23 | Tiempo real con Azure SignalR Service: la campana del front se actualiza sin recargar | propuesta |

Mecanismo decidido (29-nov-2026): la notificación y el correo pendiente se guardan **en la misma transacción** que
la operación de negocio (tabla de salida en SQL, patrón *outbox*), así que no se pierden si la app se reinicia; un
proceso en segundo plano envía el correo con reintentos. No se usa Service Bus: añadiría un recurso y un costo
(Standard ≈ USD 10 al mes de base, fuente secundaria, por verificar) sin cerrar la ventana entre guardar y
encolar, que solo cierra la fila en la misma transacción.

### 6.2 Eventos, destinatarios y canales (`propuesta`)

| Evento | Quién recibe | En la app | Correo |
|---|---|---|---|
| Pedido nuevo | Artesano | Sí | Sí |
| Pedido confirmado (resumen del checkout) | Comprador | Sí | Sí (**por confirmar**) |
| Pedido en preparación | Comprador | Sí | No |
| Pedido enviado | Comprador | Sí | Sí |
| Pedido entregado | Artesano | Sí | Sí |
| Pedido cancelado | Artesano | Sí | Sí |
| Verificación de artesano resuelta (aprobada o rechazada) | Artesano | Sí | Sí |
| Artesano nuevo pendiente de verificación | Soporte | Sí | No |
| Caso de soporte nuevo | Soporte | Sí | No |
| Mensaje en un caso | La otra parte del caso | Sí | Sí |
| Cambio de estado de un caso | Quien abrió el caso | Sí | Solo «Resuelto» |
| Caso asignado | Agente asignado | Sí | No |
| Reseña nueva | Artesano del producto | Sí | No |

Verificación contra el código (29-nov-2026): cada punto coincide con un `Activity.Log` del backend de hoy, **salvo
«mensaje en un caso»**, cuyo handler no registra actividad. Auditor y Contenido no reciben eventos hoy; la campana
se monta igual en sus paneles para poder sumar eventos después.

Actualización 05-dic-2026 (`estado objetivo`, feature 012 / BR-25): el correo de bienvenida sale al verificar el correo; el registro de comprador envía antes un enlace de verificación de un solo uso. Código escrito y probado en local, sin desplegar. Texto original: correo de bienvenida (el registro no verifica el correo, así que podría usarse
para enviar correo a terceros), confirmación al solicitante del caso y avisos al autor de su propia acción.

### 6.3 Recursos de Azure que se crearían y su costo

Fecha de consulta de precios: 29-nov-2026. Ningún precio es cotización; todos quedan `por verificar` con la
calculadora de Azure.

| Recurso | Para qué | Costo | Fuente |
|---|---|---|---|
| Azure SignalR Service | Tiempo real. Free solo para desarrollo (20 conexiones y 20.000 mensajes por día); con usuarios reales, Standard (1.000 conexiones y 1 millón de mensajes por día incluidos por unidad) | Free: USD 0. Standard: ≈ USD 49 al mes por unidad | Límites: Microsoft Learn y página de precios de Azure. El importe de Standard es de fuente secundaria (2022): la página oficial no mostró precios en la consulta |
| Email Communication Services | Administra el dominio desde el que se envía | Sin cargo propio documentado; el cobro es por envío | Microsoft Learn |
| Azure Communication Services (correo) | Envía los correos | USD 0,00025 por correo + USD 0,00012 por MB. Ejemplo propio: 1.000 correos de 0,2 MB ≈ USD 0,27 | Microsoft Learn («Email pricing»; las cifras son ilustrativas y pueden no ser las vigentes) |
| Dominio propio para el remitente | Verificado con SPF y DKIM; requisito para correo a usuarios reales | **Por cotizar** (depende del registrador) | — |
| App Service (existente) | Activar «Always On» para que no se duerman los procesos en segundo plano | Sin costo adicional en el plan actual | Plan B1 Linux confirmado por el usuario en el portal (29-nov-2026); B1 admite Always On |

Límites de envío (condicionan el piloto):

- **Dominio administrado por Azure** (`*.azurecomm.net`): 5 correos por minuto y 10 por hora por suscripción, **no
  ampliable**; es solo para pruebas. Fuente: respuesta de personal de Microsoft en Microsoft Q&A, que remite a los
  límites del servicio (consulta 29-nov-2026).
- **Dominio propio**: 30 correos por minuto y 100 por hora por defecto, ampliable con solicitud. Fuente:
  respuesta de un moderador voluntario en Microsoft Q&A (consulta 29-nov-2026); `por verificar`.

Consecuencia: el correo de pedidos **no se activa para usuarios reales sin dominio propio verificado**. Mientras
tanto se desarrolla con el dominio de pruebas.

### 6.4 Pendientes de esta sección

- Compra del dominio propio: el usuario lo está evaluando (29-nov-2026).
- Desarrollo del sistema de notificaciones: **sin estimar** (no se inventan horas; se estima con autorización).
- Los correos de pedido incluyen el correo de la contraparte (decidido por el usuario el 27-nov-2026, porque hoy no hay
  otro canal para coordinar el pago directo). Comparte datos personales: validar con la asesoría legal (O10).
- El plan real de App Service es B1; la tabla de costos de la web supone B2. Conciliar tras verificar precios.

Hoy es `estado objetivo`. Al desplegar y verificar, esta sección pasa a `espejo del backend hoy` y el diagrama ER
incorpora la entidad `Notification`.
