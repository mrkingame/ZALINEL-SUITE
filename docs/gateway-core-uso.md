# Uso Inicial De `gateway-core.js`

Archivo:

`/shared/gateway-core.js`

## Objetivo

Entregar una base comun para que todas las herramientas:

- generen el mismo envelope
- usen ids coherentes
- validen estructura minima
- normalicen historicos al leer

## Lo Que Hace Este Core

### 1. Crear ids

```js
ZalinelGatewayCore.buildRecordId('bitacora_nota');
```

### 2. Crear envelope comun

```js
const record = ZalinelGatewayCore.buildEnvelope('bitacora_nota', payload, {
  autor: 'Ignacio Salazar',
  estado: 'activo',
  tags: ['riesgo', 'procedimiento'],
  source: {
    tool: 'bitacora_suite',
    tool_version: 'V2.5',
    origin_file: 'BIT_SUITE_20260430_1830.html',
    cliente: 'Quipasur Ltda',
    equipo: 'ZH780L-40'
  }
});
```

### 3. Validar estructura minima

```js
const check = ZalinelGatewayCore.validateEnvelope(record);
if (!check.ok) console.error(check.errors);
```

### 4. Normalizar un historico

```js
const normalized = ZalinelGatewayCore.normalizeCommonRecord(legacyData, {
  tool: 'operation_suite',
  record_type: 'produccion_turno',
  cliente: 'Quipasur Ltda',
  equipo: 'ZH780L-40'
});
```

## Lo Que No Hace Aun

Este core no reemplaza a los adaptadores por herramienta.

Todavia falta crear:

- `gateway-operation-suite.js`
- `gateway-bitacora.js`
- `gateway-proceditor.js`

Esos adaptadores seran responsables de:

- capturar datos internos de cada herramienta
- armar el payload correcto
- decidir como importar los registros relevantes

## Regla Practica

El core comun no debe aprender la UI de ninguna herramienta.

Debe:

- hablar el lenguaje comun
- dejar que cada herramienta traduzca su propia realidad
