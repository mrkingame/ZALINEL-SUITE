# Validacion Terreno Mayo

Documento interno para revisar la coherencia del sistema mientras ZALINEL comienza a operar el proceso con registro nativo.

## Alcance

- Fecha de corte operativa: `2026-05-04`
- Antes de esa fecha:
  - los datos historicos sirven como referencia
  - no se exige rehidratacion ni precision fina total
- Desde esa fecha:
  - los registros de `Operation Suite` pasan a ser la referencia principal
  - el `Dashboard` debe conversar con esos JSON sin contradicciones relevantes

## Checklist

### 1. Mezcla vs fabricado

- Revisar si `kg mezcla` del turno coincide con el pesado post-mezclador esperado.
- Confirmar que `kg fabricados + kg scrap` nunca supere `kg mezcla`.
- Verificar que el descuento de `1.5 kg` por maxisaco se refleje de forma consistente.

### 2. Arena no utilizada

- Verificar si `arena no utilizada` baja cuando el turno esta bien cerrado y bien clasificado.
- Confirmar que no este absorbiendo perdidas que en realidad si fueron registradas en:
  - `merma campana`
  - `merma suelo`
  - `merma mezclador`
  - `sacos personalizados`

### 3. Residual no explicado

- Revisar si el residual tiende a valores razonables.
- Levantar alerta si:
  - aparece alto en muchos turnos seguidos
  - supera visualmente lo esperable como ruido normal
- Tomarlo como indicador de:
  - dato faltante
  - clasificacion incompleta
  - formula que aun necesite ajuste

### 4. Scrap

- Confirmar que el scrap de turno se vea coherente con la observacion real de planta.
- Revisar si `% scrap` sube o baja de forma logica segun los eventos reportados.

### 5. Mermas en sacos

- Validar que `merma campana`, `merma suelo` y las personalizadas salgan donde corresponde.
- Confirmar que las mermas personalizadas no metan ruido innecesario en el dashboard ejecutivo.

### 6. Merma mezclador

- Revisar si el valor neto tiene sentido entre lotes.
- Observar especialmente turnos con:
  - cambio de lote
  - mezcla sobrante
  - limpiezas
- Validar si el carry/offset va cerrando mejor el balance.

### 7. Dashboard vs informe

- Comparar algunos turnos reales entre:
  - informe visual
  - JSON exportado
  - dashboard leyendo desde JSON
- Confirmar coincidencia en los KPI principales:
  - mezcla
  - fabricado
  - scrap
  - arena no utilizada
  - residual

### 8. Historicos vs nativos

- No exigir perfeccion a historicos previos al `2026-05-04`.
- Concentrar la validacion fina en registros nativos ZALINEL.

### 9. Casos a observar con prioridad

- Turnos con mucho scrap.
- Turnos con cambio de formato.
- Turnos con multiples lotes.
- Turnos con arrastre entre lotes.
- Turnos con mermas personalizadas.
- Turnos con pallet incompleto y continuidad.

### 10. Senal de sistema sano

Vamos a considerar que el sistema esta madurando bien si:

- el residual tiende a bajar o estabilizarse
- mezcla, fabricado y scrap cierran con logica
- los operadores no necesitan corregir demasiadas cosas manualmente
- el dashboard cuenta una historia parecida a la realidad de terreno

## Nota interna

Este documento sirve como guia de inspeccion rapida. Si durante mayo detectamos patrones repetidos, conviene abrir un documento aparte con:

- fecha del hallazgo
- modulo afectado
- sintoma observado
- hipotesis
- ajuste aplicado
