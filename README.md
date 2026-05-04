# ZALINEL Suite

Guia maestra de uso, arquitectura practica y colaboracion con IA para la Suite local de ZALINEL.

Este README no reemplaza la documentacion tecnica detallada de `config/` y `docs/`. Su objetivo es que una persona o una IA nueva pueda entender rapidamente:

- que es la Suite hoy
- cual es la fuente de verdad del sistema
- como se relacionan los modulos
- que esta ya estandarizado
- que sigue siendo historico o transicional
- como trabajar sin romper la arquitectura

## Estado de repositorios

La estrategia actual de repositorios es:

- `ZALINEL SUITE` como repositorio principal de arquitectura, modulos, adaptadores, documentacion y estructura comun
- `BITACORA TERRENO` como aplicacion movil separada, asociada a la Suite, con su propia evolucion operativa

Para mantener el repositorio principal limpio y portable:

- los respaldos en `versiones anteriores/` se conservan localmente
- los registros operativos vivos en `data/` se mantienen fuera del versionado por defecto
- los ejemplos, contratos y estructura base si forman parte del repositorio

## 1. Proposito de la Suite

`ZALINEL SUITE` es una plataforma local, basada en archivos, para operar, registrar, analizar y visualizar informacion industrial.

La Suite esta pensada para:

- capturar realidad operacional en terreno y en planta
- guardar registros independientes en carpeta
- separar dato estructurado de visualizacion HTML
- permitir que modulos distintos conversen sin depender del DOM interno de otros
- mantener un backend pasivo, portable y facil de sincronizar

Backend pasivo actual:

- OneDrive

Backend pasivo futuro posible:

- cualquier carpeta local o servicio de sincronizacion que mantenga la estructura de archivos

La idea central es que el sistema dependa de la carpeta de trabajo, no del proveedor que la sincroniza.

## 2. Estructura base

Ruta base esperada:

`C:\Users\Ignacio\OneDrive\ZALINEL\PROGRAMAS\ZALINEL SUITE`

Estructura principal:

- `index.html`: portal principal de la Suite
- `modulos/`: wrappers y modulos visibles al usuario
- `shared/`: logica comun reutilizable
- `adapters/`: adaptadores gateway por herramienta
- `config/`: contrato, arquitectura y configuracion del sistema
- `docs/`: documentacion explicativa y guias internas
- `data/`: registros del sistema por dominio
- `versiones anteriores/`: backups obligatorios antes de modificar la Suite

Subcarpetas de datos relevantes:

- `data/produccion`
- `data/bitacora`
- `data/procedimientos`
- `data/eventos`
- `data/rcm`

## 3. Modulos y estado actual

### Operation Suite

Rol:

- captura operacion productiva del turno
- lotes, mangas, scrap, pallets, insumos, eventos, nota, ventana operativa

Estado actual:

- modulo mas avanzado en integracion con gateway
- exporta JSON estandarizado
- importa JSON estandarizado
- sigue pudiendo trabajar con HTML historico

Realidad actual:

- el JSON ya sirve para rehidratacion del estado reciente
- el HTML del informe pasa a ser principalmente salida visual

### Dashboard

Rol:

- lectura ejecutiva de produccion
- KPI, tendencias, scrap, eventos, masa, calidad, operacion

Estado actual:

- lector mixto, pero ya prioriza JSON de produccion
- si encuentra HTML y JSON equivalentes, prioriza JSON
- abre como pagina principal para no romper `File System Access API`

### Bitacora Suite

Rol:

- mensajes, observaciones, seguridad, anomalias, ideas y evidencias de terreno

Estado actual:

- se mantiene basada en HTML por ahora
- ya conversa con la carpeta vinculada de la Suite
- no esta migrada al gateway en esta etapa

Nota importante:

- Bitacora es el unico modulo que, por ahora, seguimos tratando como HTML nativo del sistema
- esto es deliberado por su uso de fotos y por estabilidad operativa

### Proceditor

Rol:

- creacion y exportacion de procedimientos operativos

Estado actual:

- el editor sigue siendo su propia herramienta
- la biblioteca/visualizador dentro de la Suite esta en evolucion
- los procedimientos tienen buen potencial para trabajar con JSON como fuente principal

Nota importante:

- hoy se considera valido mantener los procedimientos como HTML visuales y JSON estructurados, afinando el flujo segun uso real

## 4. Vinculacion unica de carpeta

La Suite ya trabaja con la idea de **una sola vinculacion de carpeta raiz**.

Eso significa:

- el usuario vincula una vez la carpeta raiz de `ZALINEL SUITE`
- el sistema recuerda ese handle
- luego cada modulo resuelve por si mismo su subruta correcta en `data/`

Archivo comun de esta logica:

- `shared/suite-fs.js`

Resultado esperado:

- `Dashboard` lee `data/produccion`
- `Bitacora` lee `data/bitacora`
- futuros visores leen `data/procedimientos`, `data/eventos`, etc.

Ventaja:

- evita vincular carpeta por modulo
- hace que la Suite se comporte como programa integrado
- reduce errores humanos

## 5. Regla de oro de datos

### HTML ya no es la verdad del sistema

Direccion actual del proyecto:

- el HTML pasa a ser presentacion, informe, respaldo visual o compatibilidad
- el JSON pasa a ser la fuente estructurada del sistema

Esto aplica especialmente a `Operation Suite`.

### JSON como registro real

La meta operativa es:

- un registro = un archivo JSON
- portable
- legible por otras herramientas
- suficientemente completo para analisis
- y, cuando el origen lo permita, rehidratable

### LocalStorage

`localStorage` sigue existiendo, pero su rol correcto es:

- memoria temporal del navegador
- continuidad local de trabajo
- buffer de sesion

No debe ser la fuente de verdad a largo plazo.

## 6. Modelo gateway

La comunicacion entre herramientas no debe depender del HTML interno de otra herramienta.

Modelo correcto:

1. cada modulo entiende su propia estructura interna
2. cada modulo exporta a un contrato comun
3. cada modulo importa solo los payloads que sabe interpretar
4. el sistema cruza informacion sobre JSON estandarizado

Piezas principales:

- `config/schema.json`: autoridad tecnica del contrato
- `shared/gateway-core.js`: capa comun
- `adapters/gateway-operation-suite.js`: primer adaptador completo

Logica del contrato:

- `envelope` comun para todos los registros
- `payload` especifico por tipo de herramienta

Tipos ya considerados:

- `produccion_turno`
- `bitacora_nota`
- `procedimiento`
- luego `evento` y `rcm`

## 7. Produccion: historico vs nativo ZALINEL

Hay un corte operacional importante.

### Antes del 2026-05-04

- datos historicos
- muchos vienen de HTML o conversiones antiguas
- sirven para referencia y analisis
- no deben prometer rehidratacion completa

### Desde el 2026-05-04

- los registros nativos ZALINEL pasan a ser la referencia principal
- la expectativa es:
  - JSON estandarizado
  - mayor detalle fino
  - consistencia entre informe, Dashboard y estado interno

Consecuencia practica:

- a los historicos se les exige conservacion y lectura
- a los nativos se les exige coherencia operativa y, cuando corresponda, rehidratacion

## 8. Estado actual del gateway por modulo

### Produccion

Estado:

- activo
- funcional
- ya probado en exportacion e importacion

Capacidades actuales:

- exportar JSON gateway
- importar JSON gateway
- leer HTML historico
- migrar HTML historico a JSON

Herramienta de migracion historica:

- `C:\Users\Ignacio\OneDrive\ZALINEL\PROGRAMAS\MIGRADORPRODHTMLJSON\CODEX\PROD_HTML_JSON_MIGRATOR-v1.0.html`

### Dashboard

Estado:

- lector mixto
- ya prioriza JSON sobre HTML cuando ambos representan el mismo registro

### Bitacora

Estado:

- fuera del gateway por ahora
- basada en HTML + carpeta vinculada

### Procedimientos

Estado:

- en exploracion
- no fijar aun una migracion rigida hasta terminar de validar el uso real del Proceditor

## 9. Logica de trabajo actual por dominio

### Produccion

- el turno se captura en `Operation Suite`
- se exporta o guarda como JSON
- el Dashboard debe leer ese JSON
- el informe HTML queda como presentacion visual o compatibilidad

### Bitacora

- la nota sigue siendo HTML
- se guarda y se carga desde `data/bitacora`
- se privilegia estabilidad sobre migracion temprana

### Procedimientos

- el Proceditor genera procedimientos y sus exportaciones
- la biblioteca en la Suite debe tender a consumir el formato que mejor conserve fidelidad visual y datos estructurados
- hoy eso se sigue afinando segun uso real

## 10. Reglas de trabajo con IA

Este apartado es critico para cualquier IA que lea este README.

### Regla 1: no improvisar arquitectura paralela

No crear:

- contratos JSON alternativos
- campos globales nuevos sin acuerdo
- modulos que lean el DOM interno de otra herramienta como estrategia principal

### Regla 2: respetar el schema

El contrato obligatorio vive en:

- `config/schema.json`

Si un historico no calza:

- se normaliza al leer
- no se escribe un formato nuevo por fuera del schema

### Regla 3: diferenciar historico de nativo

No exigir rehidratacion fina a HTML historicos si el origen no contiene suficiente estado.

### Regla 4: preferir cambios graduales

Cuando un modulo es fragil:

- preferir wrappers
- preferir capas externas
- preferir integracion minima reutilizando funciones ya existentes

Esto ya se comprobo importante en:

- `Bitacora`
- `Dashboard`
- navegacion de la Suite

### Regla 5: usar la misma funcion que ya funciona

Si un boton ya ejecuta correctamente una accion, la automatizacion segura suele ser:

- reutilizar esa misma funcion
- no reescribir una ruta nueva en paralelo

### Regla 6: prioridad absoluta de backups

Antes de modificar cualquier archivo de la Suite, se debe crear backup previo en:

- `C:\Users\Ignacio\OneDrive\ZALINEL\PROGRAMAS\ZALINEL SUITE\versiones anteriores`

Esta regla es inviolable.

Aplica a:

- `index.html`
- `modulos/*.html`
- `shared/*.js`
- `adapters/*.js`
- `config/*`
- `docs/*`

Si el cambio toca varios archivos:

- respaldar todos los afectados

## 11. Estrategia de colaboracion practica

Cuando una IA nueva entre al proyecto, conviene que asuma este orden mental:

1. leer este README
2. revisar `config/schema.json`
3. revisar `config/ARQUITECTURA_ZALINEL_SUITE_DOCUMENTO_VIVO.txt`
4. revisar `docs/gateway-arquitectura.md`
5. revisar el modulo especifico a intervenir
6. confirmar si el cambio es:
   - visual
   - de integracion
   - de gateway
   - o de logica operacional

Y luego actuar con cambios pequenos, respaldados y verificables.

## 12. Documentos complementarios clave

Leer segun necesidad:

- `config/ARQUITECTURA_ZALINEL_SUITE_DOCUMENTO_VIVO.txt`
  - vision fundacional del sistema

- `config/ZALINEL_ESTANDAR_DATOS.txt`
  - reglas obligatorias del contrato de datos

- `docs/gateway-arquitectura.md`
  - explicacion del modelo gateway

- `docs/gateway-operation-suite.md`
  - enfoque especifico de produccion

- `docs/gateway-operation-historico.md`
  - criterio para historicos de produccion

- `docs/VALIDACION_TERRENO_MAYO.md`
  - checklist de coherencia operacional en terreno

## 13. Filosofia de evolucion

La Suite no se esta construyendo como un producto cerrado desde el papel.

Se esta construyendo asi:

- primero, herramientas que funcionen en la realidad
- luego, integracion progresiva
- despues, estandarizacion del dato
- y recien al final, optimizacion profunda

Eso significa que el criterio correcto no es solo elegancia tecnica.

El criterio correcto es:

- no romper lo que ya funciona
- extraer estructura util
- dar continuidad al trabajo real
- y hacer que el sistema madure sin perder informacion historica

## 14. En una frase

La regla operativa de ZALINEL Suite hoy es esta:

**el HTML es presentacion o compatibilidad, el JSON es sistema, la carpeta vinculada es el backend, y cada modulo debe hablar el mismo idioma sin perder su identidad propia.**
