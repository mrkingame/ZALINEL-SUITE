# Gateway Operation Suite

Este documento fija el primer adaptador real del gateway para `Operation Suite`.

## Objetivo

Un mismo JSON debe servir para:

1. rehidratar el turno dentro de `Operation Suite`
2. alimentar lectura estructurada en otras herramientas
3. dejar datos consistentes para IA, dashboard y cruces futuros

## Regla Temporal Importante

- **Desde 2026-05-04**: los turnos capturados por ZALINEL deben buscar rehidratacion real
- **Antes de 2026-05-04**: los HTML historicos se migran para conservacion y analisis, no para rehidratacion

## Archivo Del Adaptador

`/adapters/gateway-operation-suite.js`

Expone `window.ZalinelOperationGateway`.

## API Inicial

- `buildPayloadFromSuiteRecord(record, options)`
- `buildEnvelopeFromSuiteRecord(record, options)`
- `importEnvelopeToSuiteRecord(envelope)`
- `canImport(record)`
- `createFileName(envelope)`

## Modelo De Trabajo

### Exportacion Nativa

`collectState()` de la herramienta sigue siendo la foto nativa del turno.

El adaptador hace:

1. toma ese state nativo
2. lo convierte a `payload.produccion_turno`
3. lo envuelve usando `gateway-core.js`
4. genera un JSON listo para `data/produccion`

### Importacion Nativa

1. se abre un JSON del gateway
2. se valida `record_type = produccion_turno`
3. el adaptador lo transforma al formato que hoy espera `loadRecord()`
4. la herramienta se rehidrata con el mismo flujo ya conocido

## Historico HTML

Los informes HTML ya exportados no deben tratarse como fuente de rehidratacion fuerte.

Se usaran para:

- rescatar resumen
- rescatar segmentos
- rescatar lotes agregados
- rescatar pesos individuales si existen
- rescatar eventos, sacos, insumos, pallets y ventana operativa cuando existan

Pero deben marcarse como:

- `source_quality.rehydratable = false`
- `source_quality.origen = html_historico` o `excel_converter`

## Decision Importante

No se usaran dos archivos separados para "analisis" y "rehidratacion" en registros nativos.

El mismo JSON debe contener:

- datos limpios para cruce
- detalle suficiente para reconstruir el turno

En cambio, los HTML migrados seran JSON analiticos/historicos con bandera de no rehidratacion.

## Campos Nativos Que Se Preservan

El payload guarda, ademas del resumen, estos grupos:

- captura y ventana operativa
- segmentos
- lotes
- mangas y scrap
- pallets
- insumos
- eventos
- nota de turno
- `rehydration.raw_state` para compatibilidad fuerte si hace falta

## Siguiente Paso Tecnico

1. construir la herramienta migradora historica de produccion
2. clasificar calidad del origen (`completo`, `parcial`, `minimo`)
3. dejar los JSON historicos listos para que el Dashboard los lea junto a los nativos
