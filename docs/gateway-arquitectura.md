# Gateway De Datos ZALINEL Suite

Este documento define la estrategia de comunicacion entre herramientas.

## Idea Central

Las herramientas no deben conversar leyendo el HTML interno de otras herramientas.

Cada modulo debe:

1. entender su propia estructura interna
2. exportar a un contrato comun
3. importar solo los payloads que sabe interpretar

## Corte Operacional

Se define un corte claro para produccion:

- **Desde 2026-05-04**: registros nativos ZALINEL
- **Antes de 2026-05-04**: historico migrado

Esto significa:

- los registros nativos deben apuntar a rehidratacion + analisis
- los historicos deben apuntar a conservacion + analisis
- no se debe forzar rehidratacion de HTML viejos si el origen no contiene estado suficiente

## Arquitectura Recomendada

### 1. Contrato comun

El archivo tecnico maestro es:

`/config/schema.json`

Ese schema define:

- un `envelope_base`
- varios `payloads`
- un bloque `source_quality` para declarar calidad y origen del dato

### 2. Core comun

La capa comun ya existe en:

`/shared/gateway-core.js`

Resuelve:

- generar `record_id`
- aplicar `created_at`
- validar campos obligatorios
- serializar JSON
- normalizar archivos historicos al leer

### 3. Adaptadores por herramienta

Cada herramienta exporta e importa mediante su propio adaptador:

- `operation-suite` -> `produccion_turno`
- `bitacora` -> `bitacora_nota`
- `proceditor` -> `procedimiento`
- `dashboard` -> lector de `produccion_turno` y luego `bitacora_nota`

Adaptador inicial creado:

`/adapters/gateway-operation-suite.js`

## Flujo De Exportacion

1. la herramienta captura sus datos internos
2. su adaptador construye el payload correcto
3. el core envuelve el payload en el envelope comun
4. se guarda un JSON por registro

## Flujo De Importacion

1. la herramienta abre un JSON
2. valida `record_type`
3. si entiende ese payload, lo renderiza
4. si es historico o incompleto, lo normaliza en memoria

## Historico Vs Nativo

### Nativo ZALINEL

Debe marcarse idealmente como:

- `source_quality.nivel = "nativo"`
- `source_quality.origen = "operation_suite_live"`
- `source_quality.rehydratable = true` si realmente conserva estado fino suficiente

### Historico Migrado

Debe marcarse como:

- `source_quality.nivel = "completo" | "parcial" | "minimo"`
- `source_quality.origen = "html_historico"` o `"excel_converter"`
- `source_quality.rehydratable = false`
- `source_quality.faltantes = [...]`

## Decisiones Tomadas

- se mantiene `schema.json` como autoridad tecnica unica
- `docs/contrato-datos.json` pasa a historico
- los ejemplos de `config/` pasan a representar payloads reales
- `Operation Suite` es el primer piloto completo de exportacion + rehidratacion
- cada registro se guardara como un JSON independiente, no como archivo maestro unico
- la migracion historica de produccion no intentara inventar detalle que no exista en el HTML

## Proximo Paso Tecnico

El siguiente hito del gateway deberia ser:

1. crear la herramienta migradora de `HTML -> JSON historico`
2. clasificar cada HTML como `completo`, `parcial` o `minimo`
3. guardar un JSON por archivo en `data/produccion`
4. mantener los HTML originales como respaldo visual
