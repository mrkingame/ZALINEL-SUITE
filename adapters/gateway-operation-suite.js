(function (global) {
  'use strict';

  var core = global.ZalinelGatewayCore;
  if (!core) {
    throw new Error('ZalinelGatewayCore es requerido antes de cargar gateway-operation-suite.js');
  }

  var TOOL = 'operation_suite';
  var RECORD_TYPE = 'produccion_turno';
  var CLIENTE_DEFAULT = 'QUIPASUR LTDA';

  function clone(value) {
    return core.clone(value);
  }

  function toNumber(value, fallback) {
    var n = Number(value);
    return Number.isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  }

  function str(value) {
    return String(value || '').trim();
  }

  function array(value) {
    return Array.isArray(value) ? value : [];
  }

  function buildSegmentId(segment, index) {
    return str(segment.segment_id || segment.id || segment.tipo || ('segmento_' + (index + 1))).replace(/\s+/g, '_');
  }

  function buildLoteId(lote, segId, index) {
    return str(lote.lote_id || lote.id || (segId + '_lote_' + (index + 1)));
  }

  function buildMangaItemId(segId, loteId, item, index) {
    return str(item.item_id || item.id || (segId + '__' + loteId + '__item_' + (index + 1)));
  }

  function inferLoteVisualState(lote) {
    var explicit = str(lote.estado_visual || lote.estado || '');
    if (explicit) return explicit;
    var mangas = array(lote.mangas);
    var hasWeight = mangas.some(function (m) { return toNumber(m.peso, NaN) > 0; });
    var allAssigned = mangas.length > 0 && mangas.every(function (m) { return !!m.pallet_id; });
    if (allAssigned) return 'paletizado';
    if (hasWeight) return 'desarrollando';
    return 'programado';
  }

  function summarizeSegment(segment) {
    var lotes = array(segment.lotes);
    var kgFabricado = 0;
    var kgScrap = 0;
    var totalMangas = 0;
    var kgMezcla = 0;

    lotes.forEach(function (lote) {
      kgMezcla += toNumber(lote.kg_real || lote.kg || 0);
      array(lote.mangas).forEach(function (m) {
        var peso = toNumber(m.peso, 0);
        if (peso <= 0) return;
        if (m.scrap) kgScrap += peso;
        else {
          kgFabricado += peso;
          totalMangas += 1;
        }
      });
    });

    return {
      kg_fabricado: +kgFabricado.toFixed(3),
      kg_scrap: +kgScrap.toFixed(3),
      kg_mezcla: +kgMezcla.toFixed(3),
      total_mangas: totalMangas,
      peso_promedio: totalMangas ? +(kgFabricado / totalMangas).toFixed(3) : 0
    };
  }

  function buildPayloadFromSuiteRecord(record, options) {
    var rec = record || {};
    var cfg = options || {};
    var segments = array(rec.segments);
    var segmentMap = {};
    var flatLotes = [];
    var payloadSegments = segments.map(function (segment, segmentIndex) {
      var segId = buildSegmentId(segment, segmentIndex);
      segmentMap[segId] = str(segment.tipo || '');
      var payloadLotes = array(segment.lotes).map(function (lote, loteIndex) {
        var loteId = buildLoteId(lote, segId, loteIndex);
        var payloadMangas = array(lote.mangas).map(function (item, itemIndex) {
          return {
            item_id: buildMangaItemId(segId, loteId, item, itemIndex),
            ordinal: itemIndex + 1,
            peso: item.peso === null || item.peso === undefined ? null : toNumber(item.peso, 0),
            scrap: !!item.scrap,
            causa: str(item.causa || ''),
            out_of_range: !!item.out_of_range,
            pallet_id: item.pallet_id || null
          };
        });

        var payloadLote = {
          lote_id: loteId,
          segment_id: segId,
          tipo: str(segment.tipo || ''),
          kg_base: toNumber(lote.kg_base),
          kg_resinas: toNumber(lote.kg_resinas, 16.9),
          kg_teorico: +(toNumber(lote.kg_base) + toNumber(lote.kg_resinas, 16.9)).toFixed(3),
          kg_real: lote.kg_real === null || lote.kg_real === undefined ? null : toNumber(lote.kg_real),
          kg_disponible_final: lote.kg_disponible_final === null || lote.kg_disponible_final === undefined ? null : toNumber(lote.kg_disponible_final),
          carry_in: toNumber(lote.carry_in),
          kg_merma_mezclador: lote.kg_merma_mezclador === null || lote.kg_merma_mezclador === undefined ? null : toNumber(lote.kg_merma_mezclador),
          estado_visual: inferLoteVisualState(lote),
          mangas: payloadMangas
        };

        flatLotes.push(payloadLote);
        return payloadLote;
      });

      return {
        segment_id: segId,
        tipo: str(segment.tipo || ''),
        codigo: str(segment.codigo || ''),
        p1_nom: segment.p1_nom == null ? null : toNumber(segment.p1_nom),
        p1_min: segment.p1_min == null ? null : toNumber(segment.p1_min),
        p1_max: segment.p1_max == null ? null : toNumber(segment.p1_max),
        resumen: summarizeSegment({ lotes: payloadLotes }),
        lotes: payloadLotes.map(function (l) { return l.lote_id; })
      };
    });

    var payloadPallets = array(rec.pallets).map(function (pallet, index) {
      var palletId = str(pallet.pallet_id || pallet.codigo || ('pallet_' + (index + 1)));
      return {
        pallet_id: palletId,
        segment_id: str(pallet.segId || pallet.segment_id || ''),
        tipo: str(pallet.tipo || pallet.formato || ''),
        capacidad: toNumber(pallet.capacidad || pallet.cap),
        mangas: toNumber(pallet.mangas),
        kg: toNumber(pallet.kg),
        estado: str(pallet.estado || 'activo'),
        lotes: core.uniqueArray(str(pallet.lotes || '').split(',').map(function (x) { return str(x); }).filter(Boolean)),
        mangas_asignadas: array(pallet.mangas_asignadas).map(function (item, itemIndex) {
          return {
            item_id: str(item.item_id || item.id || (palletId + '_item_' + (itemIndex + 1))),
            peso: toNumber(item.peso),
            lote_id: str(item.lote_id || item.lote || ''),
            segment_id: str(item.segment_id || item.segId || pallet.segId || ''),
            formato: str(item.formato || item.tipo || pallet.tipo || '')
          };
        })
      };
    });

    var payloadEventos = array(rec.eventos).map(function (evento, index) {
      return {
        evento_id: str(evento.evento_id || evento.id || ('evento_' + (index + 1))),
        tipo: str(evento.tipo || ''),
        inicio_str: str(evento.inicio_str || ''),
        fin_str: str(evento.fin_str || ''),
        inicio_ts: toNumber(evento.inicio_ts),
        duracion_min: toNumber(evento.duracion_min),
        detiene: !!evento.detiene,
        detiene_categoria: str(evento.detiene_categoria || ''),
        obs: str(evento.obs || ''),
        obs_cierre: str(evento.obs_cierre || ''),
        etiquetas: core.uniqueArray(evento.etiquetas || []),
        abierto: !!evento.abierto,
        edit_log: array(evento.editLog || evento.edit_log)
      };
    });

    var kgBase = flatLotes.reduce(function (sum, lote) { return sum + toNumber(lote.kg_base); }, 0);
    var kgMezcla = flatLotes.reduce(function (sum, lote) { return sum + toNumber(lote.kg_real); }, 0);
    var kgFabricado = flatLotes.reduce(function (sum, lote) {
      return sum + array(lote.mangas).reduce(function (acc, item) {
        return acc + (!item.scrap ? toNumber(item.peso) : 0);
      }, 0);
    }, 0);
    var kgScrap = flatLotes.reduce(function (sum, lote) {
      return sum + array(lote.mangas).reduce(function (acc, item) {
        return acc + (item.scrap ? toNumber(item.peso) : 0);
      }, 0);
    }, 0);
    var kgMermaMezclador = flatLotes.reduce(function (sum, lote) { return sum + toNumber(lote.kg_merma_mezclador); }, 0);
    var kgMermaCampana = array(rec.sacos).filter(function (saco) { return str(saco.tipo) === 'merma_campana' || str(saco.tipo) === 'campana'; }).reduce(function (sum, saco) { return sum + toNumber(saco.kg); }, 0);
    var kgMermaIdentificada = array(rec.sacos).reduce(function (sum, saco) { return sum + toNumber(saco.kg); }, 0);
    var totalMangas = flatLotes.reduce(function (sum, lote) {
      return sum + array(lote.mangas).filter(function (item) { return !item.scrap && toNumber(item.peso) > 0; }).length;
    }, 0);
    var kgNoUtilizado = +(kgMezcla - kgFabricado - kgScrap).toFixed(3);
    var kgMermaNoIdentificada = +(kgNoUtilizado - kgMermaMezclador - kgMermaIdentificada).toFixed(3);
    var pesoPromedio = totalMangas ? +(kgFabricado / totalMangas).toFixed(3) : 0;
    var eficiencia = kgMezcla > 0 ? +(kgFabricado / kgMezcla * 100).toFixed(2) : 0;
    var bruto = 0;
    var neto = 0;
    if (str(rec.inicio) && str(rec.termino)) {
      bruto = toNumber(cfg.bruto_min, 0);
    }
    if (rec.ventana_operativa) {
      bruto = toNumber(rec.ventana_operativa.bruto_min, bruto);
      neto = toNumber(rec.ventana_operativa.neto_min, neto);
    }

    return {
      fecha: str(rec.fecha || core.localDate()),
      turno: rec.turno == null ? '' : rec.turno,
      tipo_turno: str(rec.tipo_turno || ''),
      equipo: {
        cliente: str(cfg.cliente || rec.cliente || CLIENTE_DEFAULT),
        linea: str(cfg.linea || rec.linea || ''),
        equipo_id: str(cfg.equipo_id || rec.equipo || '')
      },
      captura: {
        inicio: str(rec.inicio || ''),
        termino: str(rec.termino || ''),
        primer_disparo: str(rec.primer_disparo || ''),
        productivo_fin: str(rec.productivo_fin || ''),
        productivo_estado: str(rec.productivo_estado || ''),
        ciclo_inicio_ts: rec.ciclo_inicio_ts || '',
        ciclo_acumulado_ms: toNumber(rec.ciclo_acumulado_ms),
        ciclo_ultimo_seg: toNumber(rec.ciclo_ultimo_seg),
        ciclo_log: array(rec.ciclo_log),
        productivo_log: array(rec.productivo_log)
      },
      ventana_operativa: {
        inicio: str(rec.inicio || ''),
        termino: str(rec.termino || ''),
        bruto_min: bruto,
        neto_min: neto
      },
      resumen: {
        kg_base: +kgBase.toFixed(3),
        kg_mezcla: +kgMezcla.toFixed(3),
        kg_fabricado: +kgFabricado.toFixed(3),
        kg_scrap: +kgScrap.toFixed(3),
        kg_no_utilizado: kgNoUtilizado,
        kg_merma_mezclador: +kgMermaMezclador.toFixed(3),
        kg_merma_campana: +kgMermaCampana.toFixed(3),
        kg_merma_identificada: +kgMermaIdentificada.toFixed(3),
        kg_merma_no_identificada: +kgMermaNoIdentificada.toFixed(3),
        total_mangas: totalMangas,
        peso_promedio: pesoPromedio,
        eficiencia_pct: eficiencia
      },
      segmentos: payloadSegments,
      lotes: flatLotes,
      sacos: array(rec.sacos).map(function (saco) {
        return {
          kg: toNumber(saco.kg),
          tipo: str(saco.tipo || ''),
          detalle: str(saco.detalle || '')
        };
      }),
      pallets: payloadPallets,
      insumos: array(rec.insumos).map(function (insumo) {
        return {
          nombre: str(insumo.nombre || ''),
          cantidad: toNumber(insumo.cantidad),
          unidad: str(insumo.unidad || 'kg')
        };
      }),
      eventos: payloadEventos,
      nota_turno: str(rec.nota || rec.nota_turno || ''),
      rehydration: {
        suite_record_id: str(rec.id || ''),
        version_origen: str(cfg.tool_version || ''),
        raw_state: clone({
          primer_disparo: rec.primer_disparo || '',
          productivo_fin: rec.productivo_fin || '',
          productivo_estado: rec.productivo_estado || '',
          productivo_log: array(rec.productivo_log),
          ciclo_inicio_ts: rec.ciclo_inicio_ts || '',
          ciclo_acumulado_ms: toNumber(rec.ciclo_acumulado_ms),
          ciclo_ultimo_seg: toNumber(rec.ciclo_ultimo_seg),
          ciclo_log: array(rec.ciclo_log)
        })
      }
    };
  }

  function buildEnvelopeFromSuiteRecord(record, options) {
    var rec = record || {};
    var cfg = options || {};
    var payload = buildPayloadFromSuiteRecord(rec, cfg);
    var recordId = cfg.record_id || core.buildRecordId(RECORD_TYPE, {
      date: cfg.date,
      suffix: [payload.fecha, 't' + str(payload.turno), payload.equipo.equipo_id || 'equipo'].filter(Boolean).join('_')
    });

    return core.buildEnvelope(RECORD_TYPE, payload, {
      record_id: recordId,
      date: cfg.date,
      autor: cfg.autor || rec.autor || '',
      estado: cfg.estado || 'activo',
      tags: core.uniqueArray(cfg.tags || rec.tags || []),
      source: {
        tool: TOOL,
        tool_version: cfg.tool_version || '',
        origin_file: cfg.origin_file || '',
        cliente: payload.equipo.cliente || CLIENTE_DEFAULT,
        equipo: payload.equipo.equipo_id || ''
      }
    });
  }

  function importEnvelopeToSuiteRecord(envelope) {
    var normalized = core.normalizeCommonRecord(envelope, { record_type: RECORD_TYPE, tool: TOOL });
    if (normalized.record_type !== RECORD_TYPE) {
      throw new Error('record_type incompatible para Operation Suite');
    }
    var payload = normalized.payload || {};
    var segMap = {};
    array(payload.segmentos).forEach(function (segment) {
      segMap[str(segment.segment_id)] = {
        tipo: str(segment.tipo || ''),
        codigo: str(segment.codigo || ''),
        p1_nom: segment.p1_nom == null ? null : toNumber(segment.p1_nom),
        p1_min: segment.p1_min == null ? null : toNumber(segment.p1_min),
        p1_max: segment.p1_max == null ? null : toNumber(segment.p1_max),
        lotes: []
      };
    });

    array(payload.lotes).forEach(function (lote) {
      var segId = str(lote.segment_id || '');
      if (!segMap[segId]) {
        segMap[segId] = {
          tipo: str(lote.tipo || ''),
          codigo: '',
          p1_nom: null,
          p1_min: null,
          p1_max: null,
          lotes: []
        };
      }
      segMap[segId].lotes.push({
        id: str(lote.lote_id || ''),
        kg: toNumber(lote.kg_teorico || 0),
        kg_base: toNumber(lote.kg_base || 0),
        kg_resinas: toNumber(lote.kg_resinas || 16.9),
        kg_real: lote.kg_real == null ? null : toNumber(lote.kg_real),
        carry_in: toNumber(lote.carry_in || 0),
        kg_merma_mezclador: lote.kg_merma_mezclador == null ? null : toNumber(lote.kg_merma_mezclador),
        estado_visual: str(lote.estado_visual || ''),
        mangas: array(lote.mangas).map(function (item) {
          return {
            id: str(item.item_id || ''),
            peso: item.peso == null ? null : toNumber(item.peso),
            scrap: !!item.scrap,
            causa: str(item.causa || ''),
            out_of_range: !!item.out_of_range,
            pallet_id: item.pallet_id || null
          };
        })
      });
    });

    var segments = Object.keys(segMap).map(function (segId) {
      return {
        tipo: segMap[segId].tipo,
        codigo: segMap[segId].codigo,
        p1_nom: segMap[segId].p1_nom,
        p1_min: segMap[segId].p1_min,
        p1_max: segMap[segId].p1_max,
        lotes: segMap[segId].lotes,
        scraps: []
      };
    });

    return {
      id: payload.rehydration && payload.rehydration.suite_record_id ? payload.rehydration.suite_record_id : (normalized.record_id || ''),
      fecha: str(payload.fecha || ''),
      turno: payload.turno == null ? '' : payload.turno,
      tipo_turno: str(payload.tipo_turno || ''),
      inicio: str((payload.captura || {}).inicio || ''),
      termino: str((payload.captura || {}).termino || ''),
      primer_disparo: str((payload.captura || {}).primer_disparo || ''),
      productivo_fin: str((payload.captura || {}).productivo_fin || ''),
      productivo_estado: str((payload.captura || {}).productivo_estado || ''),
      productivo_log: array((payload.captura || {}).productivo_log),
      ciclo_inicio_ts: (payload.captura || {}).ciclo_inicio_ts || '',
      ciclo_acumulado_ms: toNumber((payload.captura || {}).ciclo_acumulado_ms || 0),
      ciclo_ultimo_seg: toNumber((payload.captura || {}).ciclo_ultimo_seg || 0),
      ciclo_log: array((payload.captura || {}).ciclo_log),
      nota: str(payload.nota_turno || ''),
      segments: segments,
      sacos: array(payload.sacos),
      pallets: array(payload.pallets).map(function (pallet) {
        return {
          codigo: str(pallet.pallet_id || ''),
          tipo: str(pallet.tipo || ''),
          formato: str(pallet.tipo || ''),
          cap: toNumber(pallet.capacidad || 0),
          capacidad: toNumber(pallet.capacidad || 0),
          mangas: toNumber(pallet.mangas || 0),
          kg: toNumber(pallet.kg || 0),
          lotes: array(pallet.lotes).join(', '),
          segId: str(pallet.segment_id || ''),
          estado: str(pallet.estado || 'activo'),
          mangas_asignadas: array(pallet.mangas_asignadas).map(function (item) {
            return {
              id: str(item.item_id || ''),
              formato: str(item.formato || ''),
              estado: 'asignado',
              pallet_id: str(pallet.pallet_id || ''),
              peso: toNumber(item.peso || 0),
              lote: str(item.lote_id || ''),
              segId: str(item.segment_id || '')
            };
          })
        };
      }),
      insumos: array(payload.insumos),
      eventos: array(payload.eventos).map(function (evento) {
        return {
          id: str(evento.evento_id || ''),
          tipo: str(evento.tipo || ''),
          inicio_str: str(evento.inicio_str || ''),
          fin_str: str(evento.fin_str || ''),
          inicio_ts: toNumber(evento.inicio_ts || 0),
          obs: str(evento.obs || ''),
          obs_cierre: str(evento.obs_cierre || ''),
          detiene: !!evento.detiene,
          detiene_categoria: str(evento.detiene_categoria || ''),
          etiquetas: array(evento.etiquetas),
          duracion_min: toNumber(evento.duracion_min || 0),
          abierto: !!evento.abierto,
          editLog: array(evento.edit_log)
        };
      }),
      ts: Date.now(),
      _gateway: {
        imported_from: normalized.record_id,
        schema_version: normalized.schema_version || core.version,
        autor: normalized.autor || '',
        created_at: normalized.created_at || '',
        source: clone(normalized.source || {})
      }
    };
  }

  function canImport(record) {
    try {
      var normalized = core.normalizeCommonRecord(record, { tool: TOOL });
      return normalized.record_type === RECORD_TYPE;
    } catch (err) {
      return false;
    }
  }

  function createFileName(envelope) {
    return core.createFileName(envelope, 'json');
  }

  var api = {
    tool: TOOL,
    record_type: RECORD_TYPE,
    buildPayloadFromSuiteRecord: buildPayloadFromSuiteRecord,
    buildEnvelopeFromSuiteRecord: buildEnvelopeFromSuiteRecord,
    importEnvelopeToSuiteRecord: importEnvelopeToSuiteRecord,
    canImport: canImport,
    createFileName: createFileName
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  global.ZalinelOperationGateway = api;
})(typeof window !== 'undefined' ? window : globalThis);
