(function (global) {
  'use strict';

  var core = global.ZalinelGatewayCore;
  if (!core) {
    throw new Error('ZalinelGatewayCore es requerido antes de cargar gateway-operation-historico.js');
  }

  var TOOL = 'operation_suite';
  var RECORD_TYPE = 'produccion_turno';
  var CORTE_OPERACIONAL = '2026-05-04';

  function toNumber(value, fallback) {
    var n = Number(value);
    return Number.isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  }

  function str(value) {
    return String(value || '').trim();
  }

  function arr(value) {
    return Array.isArray(value) ? value : [];
  }

  function parseEmbeddedData(html) {
    var match = String(html || '').match(/<script[^>]*id="prod-data"[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/i);
    if (!match) return null;
    return JSON.parse(match[1].trim());
  }

  function mapSacoTipo(tipo) {
    var t = str(tipo).toLowerCase();
    if (t === 'merma_tolva') return 'merma_campana';
    if (t === 'merma_suelo') return 'merma_suelo';
    return t || 'otro';
  }

  function classifySourceQuality(data) {
    var faltantes = [];
    var porTipo = arr(data.por_tipo);
    var hasPesos = porTipo.some(function (seg) { return arr(seg.pesos).length > 0; });
    var hasEventos = arr(data.eventos).length > 0;
    var hasVentana = !!data.ventana_operativa;
    var hasInsumos = arr(data.insumos).length > 0;
    var hasPallets = arr(data.pallets).length > 0;
    var hasSacos = arr(data.sacos).length > 0;
    var hasMermaMez = data.kg_merma_mezclador !== undefined && data.kg_merma_mezclador !== null;

    if (!hasPesos) faltantes.push('pesos_individuales');
    if (!hasEventos) faltantes.push('eventos');
    if (!hasVentana) faltantes.push('ventana_operativa');
    if (!hasInsumos) faltantes.push('insumos');
    if (!hasPallets) faltantes.push('pallets');
    if (!hasSacos) faltantes.push('sacos');
    if (!hasMermaMez) faltantes.push('merma_mezclador');

    var nivel = 'completo';
    if (faltantes.length >= 5) nivel = 'minimo';
    else if (faltantes.length >= 2) nivel = 'parcial';

    return {
      nivel: nivel,
      origen: data._source === 'imported-dashboard' ? 'excel_converter' : 'html_historico',
      rehydratable: false,
      faltantes: faltantes,
      observaciones: 'Historico migrado desde HTML. Conserva lo rescatable para analisis, no para rehidratacion.'
    };
  }

  function buildSegmentId(recordDate, index, segment) {
    return core.slugify([recordDate, 'seg', index + 1, segment.tipo || 'tipo'].join('_'));
  }

  function buildPayloadFromHistoricalData(data, filename) {
    var porTipo = arr(data.por_tipo);
    var flatLotes = [];
    var payloadSegmentos = porTipo.map(function (seg, segIndex) {
      var segmentId = buildSegmentId(data.fecha, segIndex, seg);
      var lotes = arr(seg.lotes).map(function (lote, loteIndex) {
        var okCount = toNumber(lote.mangas_ok, 0);
        var scrapCount = toNumber(lote.mangas_scrap, 0);
        var pesos = arr(seg.pesos);
        var loteMangas = [];
        for (var i = 0; i < okCount; i++) {
          loteMangas.push({
            item_id: core.slugify([segmentId, lote.id || ('lote_' + (loteIndex + 1)), 'ok', i + 1].join('_')),
            ordinal: i + 1,
            peso: pesos.length ? toNumber(pesos.shift(), null) : null,
            scrap: false,
            causa: '',
            out_of_range: false,
            pallet_id: null
          });
        }
        for (var j = 0; j < scrapCount; j++) {
          loteMangas.push({
            item_id: core.slugify([segmentId, lote.id || ('lote_' + (loteIndex + 1)), 'scrap', j + 1].join('_')),
            ordinal: okCount + j + 1,
            peso: null,
            scrap: true,
            causa: '',
            out_of_range: false,
            pallet_id: null
          });
        }

        var payloadLote = {
          lote_id: str(lote.id || ('L' + (loteIndex + 1))),
          segment_id: segmentId,
          tipo: str(seg.tipo || ''),
          kg_base: 0,
          kg_resinas: 0,
          kg_teorico: toNumber(lote.kg),
          kg_real: toNumber(lote.kg),
          kg_disponible_final: null,
          carry_in: 0,
          kg_merma_mezclador: null,
          estado_visual: 'historico',
          mangas: loteMangas
        };
        flatLotes.push(payloadLote);
        return payloadLote;
      });

      return {
        segment_id: segmentId,
        tipo: str(seg.tipo || ''),
        codigo: str(seg.codigo || ''),
        p1_nom: seg.p1_nom == null ? null : toNumber(seg.p1_nom),
        p1_min: seg.p1_min == null ? null : toNumber(seg.p1_min),
        p1_max: seg.p1_max == null ? null : toNumber(seg.p1_max),
        resumen: {
          kg_fabricado: toNumber(seg.kg_fabricado),
          kg_scrap: toNumber(seg.kg_scrap),
          kg_mezcla: toNumber(seg.kg_mezcla),
          total_mangas: toNumber(seg.mangas),
          peso_promedio: toNumber(seg.peso_promedio)
        },
        lotes: lotes.map(function (l) { return l.lote_id; })
      };
    });

    var payloadEventos = arr(data.eventos).map(function (ev, index) {
      return {
        evento_id: core.slugify([data.fecha, data.turno, 'evento', index + 1, ev.tipo || 'tipo'].join('_')),
        tipo: str(ev.tipo || ''),
        inicio_str: str(ev.inicio || ''),
        fin_str: str(ev.fin || ''),
        inicio_ts: 0,
        duracion_min: toNumber(ev.duracion_min),
        detiene: !!ev.detiene,
        detiene_categoria: str(ev.detiene_categoria || ''),
        obs: str(ev.obs || ''),
        obs_cierre: str(ev.obs_cierre || ''),
        etiquetas: core.uniqueArray(ev.etiquetas),
        abierto: !!ev.abierto,
        edit_log: []
      };
    });

    var payloadPallets = arr(data.pallets).map(function (pallet, index) {
      return {
        pallet_id: str(pallet.codigo || ('pallet_' + (index + 1))),
        segment_id: str(pallet.segId || ''),
        tipo: str(pallet.tipo || pallet.formato || ''),
        capacidad: toNumber(pallet.capacidad || pallet.cap),
        mangas: toNumber(pallet.mangas),
        kg: toNumber(pallet.kg),
        estado: str(pallet.estado || 'cerrado'),
        lotes: core.uniqueArray(str(pallet.lotes || '').split(',').map(function (x) { return str(x); }).filter(Boolean)),
        mangas_asignadas: arr(pallet.mangas_asignadas).map(function (item, itemIndex) {
          return {
            item_id: str(item.id || ('pallet_item_' + (itemIndex + 1))),
            peso: toNumber(item.peso, 0),
            lote_id: str(item.lote || ''),
            segment_id: str(item.segId || pallet.segId || ''),
            formato: str(item.formato || pallet.tipo || '')
          };
        })
      };
    });

    var vo = data.ventana_operativa || null;
    var bruto = vo ? toNumber(vo.bruto) : toNumber(data.tiempo_operativo_bruto_min);
    var neto = vo ? toNumber(vo.neto) : toNumber(data.tiempo_operativo_neto_min);
    var pausas = vo ? toNumber(vo.pausas) : toNumber(data.tiempo_pausas_operativas_min);
    var detenciones = vo ? toNumber(vo.detenciones) : toNumber(data.tiempo_paros_min);

    return {
      fecha: str(data.fecha || ''),
      turno: str(data.turno || ''),
      tipo_turno: str(data.tipo_turno || ''),
      equipo: {
        cliente: 'QUIPASUR LTDA',
        linea: 'Historico migrado',
        equipo_id: porTipo.length ? str(porTipo[0].codigo || '') : ''
      },
      captura: {
        inicio: str(data.inicio || ''),
        termino: str(data.termino || ''),
        primer_disparo: '',
        productivo_fin: '',
        productivo_estado: '',
        ciclo_inicio_ts: '',
        ciclo_acumulado_ms: 0,
        ciclo_ultimo_seg: toNumber(data.tiempo_ciclo_ultimo_seg),
        ciclo_log: [],
        productivo_log: []
      },
      ventana_operativa: vo ? {
        inicio: str(vo.inicio || ''),
        termino: str(vo.fin || vo.termino || ''),
        bruto_min: bruto,
        neto_min: neto
      } : {
        inicio: '',
        termino: '',
        bruto_min: bruto,
        neto_min: neto
      },
      resumen: {
        kg_base: toNumber(data.kg_base),
        kg_mezcla: toNumber(data.kg_mezcla),
        kg_fabricado: toNumber(data.kg_fabricado),
        kg_scrap: toNumber(data.kg_scrap),
        kg_no_utilizado: toNumber(data.kg_perdida),
        kg_merma_mezclador: toNumber(data.kg_merma_mezclador),
        kg_merma_campana: arr(data.sacos).filter(function (s) { return str(s.tipo) === 'merma_tolva'; }).reduce(function (a, s) { return a + toNumber(s.kg); }, 0),
        kg_merma_identificada: arr(data.sacos).reduce(function (a, s) { return a + toNumber(s.kg); }, 0),
        kg_merma_no_identificada: Math.max(0, toNumber(data.kg_perdida) - toNumber(data.kg_merma_mezclador) - arr(data.sacos).reduce(function (a, s) { return a + toNumber(s.kg); }, 0)),
        total_mangas: toNumber(data.total_mangas),
        peso_promedio: porTipo.length ? +(porTipo.reduce(function (a, seg) { return a + toNumber(seg.peso_promedio); }, 0) / porTipo.length).toFixed(3) : 0,
        eficiencia_pct: toNumber(data.pct_eficiencia)
      },
      segmentos: payloadSegmentos,
      lotes: flatLotes,
      sacos: arr(data.sacos).map(function (s) {
        return {
          kg: toNumber(s.kg),
          tipo: mapSacoTipo(s.tipo),
          detalle: str(s.detalle || '')
        };
      }),
      pallets: payloadPallets,
      insumos: arr(data.insumos).map(function (insumo) {
        return {
          nombre: str(insumo.nombre || ''),
          cantidad: toNumber(insumo.cantidad),
          unidad: str(insumo.unidad || 'kg')
        };
      }),
      eventos: payloadEventos,
      nota_turno: str(data.nota || ''),
      rehydration: {
        suite_record_id: '',
        version_origen: str(data._version || ''),
        raw_state: {},
        rehydratable: false,
        motivo_no_rehidratable: 'HTML historico sin estado fino suficiente para reconstruir el turno vivo.',
        corte_operacional: CORTE_OPERACIONAL
      }
    };
  }

  function migrateHtmlContent(html, filename, options) {
    var data = parseEmbeddedData(html);
    if (!data) {
      throw new Error('El archivo no contiene prod-data embebido');
    }
    data._filename = filename || data._filename || '';
    var payload = buildPayloadFromHistoricalData(data, filename || '');
    var quality = classifySourceQuality(data);
    var suffixParts = [payload.fecha || 'sin-fecha', 't' + (payload.turno || 's-t'), (payload.segmentos || []).map(function (s) { return s.tipo; }).filter(Boolean).join('-') || 'sin-tipo'];
    return core.buildEnvelope(RECORD_TYPE, payload, {
      record_id: core.buildRecordId(RECORD_TYPE, { suffix: suffixParts.join('_') }),
      autor: '',
      estado: 'cerrado',
      tags: ['historico', 'html', quality.nivel],
      source: {
        tool: TOOL,
        tool_version: 'historico-migrator-v1.0',
        origin_file: filename || '',
        cliente: 'QUIPASUR LTDA',
        equipo: payload.equipo.equipo_id || ''
      },
      source_quality: quality
    });
  }

  var api = {
    tool: TOOL,
    record_type: RECORD_TYPE,
    corte_operacional: CORTE_OPERACIONAL,
    parseEmbeddedData: parseEmbeddedData,
    classifySourceQuality: classifySourceQuality,
    buildPayloadFromHistoricalData: buildPayloadFromHistoricalData,
    migrateHtmlContent: migrateHtmlContent
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  global.ZalinelOperationHistoricalGateway = api;
})(typeof window !== 'undefined' ? window : globalThis);
