# Contrato De Datos ZALINEL Suite

Este documento explica en lenguaje humano el contrato tecnico definido en:

`/config/schema.json`

## Regla Principal

Todas las herramientas deben conversar mediante:

1. un envelope comun
2. un payload especifico por tipo de registro

Eso evita que el sistema dependa del HTML interno de cada modulo.

## Envelope Comun

Todos los archivos del sistema deben conservar:

- `record_id`
- `record_type`
- `created_at`
- `source`
- `autor`
- `estado`
- `tags`
- `payload`

## Payloads Iniciales

Hoy la Suite debe priorizar estos payloads:

- `produccion_turno`
- `bitacora_nota`
- `procedimiento`

Mas adelante se consolidaran:

- `evento`
- `rcm`

## Flujo Inicial

- Operation Suite exporta `produccion_turno`
- Bitacora exporta `bitacora_nota`
- Proceditor exporta `procedimiento`
- Dashboard lee principalmente `produccion_turno` y luego `bitacora_nota`

## Compatibilidad

- Los HTML historicos siguen siendo validos como fuente de lectura
- Los nuevos registros deben tender a JSON estandarizado
- Si un historico no cumple el schema, se normaliza al leer, no al escribir

## Nota

`/docs/contrato-datos.json` ya no es autoridad tecnica.
Se conserva solo como historico para referencia.
