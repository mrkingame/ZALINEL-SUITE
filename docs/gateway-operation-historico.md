# Migracion Historica De Produccion

Este documento define la futura herramienta de conversion de HTML historico a JSON gateway.

## Objetivo

Convertir informes HTML viejos de produccion a JSON estandarizado sin inventar datos que el origen no contiene.

## Entrada Esperada

Archivos como:

- `PROD_YYYY-MM-DD_T1_430.html`
- `PROD_YYYY-MM-DD_T1_320-360.html`
- HTML rescatados por herramientas como `EXCEL_CONVERTER`

## Salida Esperada

Un JSON por archivo con:

- `record_type = produccion_turno`
- `source_quality.rehydratable = false`
- `source_quality.origen = html_historico | excel_converter`
- `source_quality.nivel = completo | parcial | minimo`
- `source_quality.faltantes = [...]`

## Niveles Recomendados

### Completo

El HTML trae, al menos:

- `por_tipo`
- `pesos`
- `lotes`
- `eventos` o `ventana_operativa`
- y parte del detalle operativo adicional

### Parcial

El HTML trae:

- `por_tipo`
- lotes agregados
- pesos individuales o resumen segmentado
- pero faltan eventos, insumos, pallets o ventana

### Minimo

El HTML solo permite rescatar:

- fecha
- turno
- tipo
- resumen general

## Regla De Oro

No inventar detalle ausente.

Si un HTML no contiene:

- pesos por manga
- pallets
- insumos
- ventana operativa
- eventos

entonces esos faltantes deben quedar explicitados y no simulados.

## Uso Esperado

1. abrir carpeta historica
2. detectar archivos validos
3. mostrar preview de calidad por archivo
4. exportar JSONs normalizados a `data/produccion`
5. conservar el HTML original como respaldo visual
