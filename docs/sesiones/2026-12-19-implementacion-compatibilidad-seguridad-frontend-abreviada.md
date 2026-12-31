# Sesión abreviada — Regresiones de compatibilidad y revisión del aislamiento

**19 y 20 de diciembre de 2026 · Integrante C · Codex CLI**

> Horarios de inicio en Argentina (UTC−3). User y Assistant contienen citas literales. Contexto y Activity son resúmenes editoriales. Se omiten los mensajes intermedios.

## Contexto histórico

Rama `feat/compatibilidad-seguridad-frontend-tdd`. Trabajo local previo al PR #141 (`6e2c194`, merge `aff96f5`).

## S20 · 20:53 · Regresiones de compatibilidad y revisión del aislamiento

## User

> [Contenido omitido por extensión]
>
> El cambio OpenSpec compatibilidad-seguridad-frontend fue revisado, aprobado por el grupo e integrado en dev.
>
> El grupo también autorizó específicamente la excepción metodológica de verde inicial para estas regresiones, dado que las protecciones productivas ya están implementadas.
>
> [Contenido omitido por extensión]

## Assistant

> [Contenido omitido por extensión]
>
> | Verificación | Resultado |
> |---|---|
> | Correspondencia con `dev` remoto | ✅ Confirmada |
> | Especificación integrada | ✅ Confirmada |
> | Aislamiento mediante dobles inertes | ✅ Acreditado |
> | Independencia entre procesos | ✅ Comprobada |
> | Línea base original | ✅ 16/16 |
> | Primera ejecución selectiva | ✅ 12/12 |
> | Primera ejecución completa actualizada | ✅ 26/26 |
> | Repetición selectiva final | ✅ 12/12 |
> | Repetición completa final | ✅ 26/26 |
> | Intentos de acceso a PostgreSQL con la aplicación | **0** |
> | Typecheck | ✅ Aprobado |
> | OpenSpec estricto | ✅ Válido |
>
> [Contenido omitido por extensión]

## Activity

En `5299c02` se tomó la base antes de ampliar la suite. Las primeras ejecuciones con cambios locales ya pasaron.

## 20 de diciembre · 00:46 · Revisión preventiva

## User

> [Contenido omitido por extensión]
>
> Las regresiones, sus criterios de aceptación, sus aserciones y el auxiliar documentos-frontend.ts fueron aprobados.
>
> [Contenido omitido por extensión]
>
> El objetivo de esta sesión es reforzar las garantías preventivas y la reproducibilidad del mecanismo de aislamiento antes del commit.
>
> No rehacer las regresiones ni modificar sus criterios o aserciones.
>
> [Contenido omitido por extensión]
>
> Antes de comenzar esta revisión, integré los nuevos cambios de dev mediante fast-forward.
>
> El HEAD pasó de 5299c02 a 01264c9.
>
> [Contenido omitido por extensión]
>
> Comprobá si existe alguna modalidad de carga en la que el auxiliar pueda devolver un módulo sin instalar el bloqueo y sin lanzar una excepción, permitiendo que la suite continúe.
>
> [Contenido omitido por extensión]
>
> Realizá las comprobaciones exclusivamente mediante procesos desechables y dobles inertes.
>
> [Contenido omitido por extensión]

## Assistant

> [Contenido omitido por extensión]
>
> | Verificación | Resultado de esta sesión |
> |---|---|
> | HEAD integrado `01264c9` | ✅ Confirmado |
> | Especificación aprobada vigente | ✅ |
> | Decisión 56 vigente | ✅ |
> | Defecto de activación silenciosa | ✅ Reproducido y corregido |
> | Experimentos con dobles inertes | ✅ 27/27 |
> | Independencia entre procesos | ✅ |
> | Bloqueo durante `exit` | ✅ |
> | Ejecución selectiva | ✅ 12/12 |
> | Archivo completo | ✅ 26/26 |
> | Intentos PostgreSQL con la aplicación | **0** |
> | Typecheck | ✅ |
> | OpenSpec estricto | ✅ |
>
> [Contenido omitido por extensión]
>
> 1. Un proceso envoltorio precargaba `aislar-pg.cjs`.
> 2. El auxiliar determinaba que ese proceso no era el objetivo.
> 3. Node almacenaba el módulo inactivo en su caché.
> 4. El envoltorio importaba posteriormente la suite.
> 5. El import de efectos laterales recuperaba el módulo almacenado.
> 6. La aplicación podía continuar sin que se instalara el bloqueo.
>
> [Contenido omitido por extensión]
>
> | Modalidad original | Código de salida | Aplicación inerte alcanzada | Delegación |
> |---|---:|---|---|
> | Envoltorio sin precarga | 1 | No | No |
> | Envoltorio con precarga | **0** | **Sí** | **Sí** |
>
> [Contenido omitido por extensión]
>
> La reproducción no importó la aplicación real ni estableció conexiones.
>
> [Contenido omitido por extensión]
>
> Reemplacé exclusivamente el import estático de la aplicación por una carga condicionada a la comprobación efectiva.
>
> [Contenido omitido por extensión]
>
> Las instrucciones quedaron incorporadas al encabezado del nuevo auxiliar manual.
>
> [Contenido omitido por extensión]
>
> | Ejecución | HEAD | Resultado | Intentos PG |
> |---|---|---:|---:|
> | Línea base histórica | `5299c02` | 16/16 | 0 |
> | Primera selectiva histórica | `5299c02` | 12/12 | 0 |
> | Primera completa histórica | `5299c02` | 26/26 | 0 |
> | Selectiva de esta revisión | `01264c9` | **12/12** | **0** |
> | Completa de esta revisión | `01264c9` | **26/26** | **0** |
>
> [Contenido omitido por extensión]
>
> | Operación | Bytes UTF-8 |
> |---|---:|
> | ConsultarBarra | 713 |
> | ObtenerCatalogo | 252 |
> | ConsultarSesion | 81 |
> | IniciarSesion | 278 |
> | CerrarSesion | 59 |
> | CrearPedido | 1129 |
> | ConsultarPedido | 174 |
> | ConsultarResenas | 124 |
> | PublicarResena multibyte | 2166 |
> | PublicarResena escapable | 1166 |
> | CambiarEstadoBarra | 253 |
>
> [Contenido omitido por extensión]
>
> **El resultado actual es de 27/27 experimentos de aislamiento, 12/12 regresiones selectivas y 26/26 tests del archivo completo, con cero intentos de PostgreSQL en las ejecuciones de la aplicación.**
>
> [Contenido omitido por extensión]

## Activity

Sobre `01264c9` con cambios locales, el informe registra typecheck aprobado y OpenSpec estricto válido. El auxiliar manual [comprobar-aislamiento.cjs](../../tests/comprobar-aislamiento.cjs) reproduce los controles con dobles y supervisa las ejecuciones seleccionadas. Los resultados preceden al merge.
