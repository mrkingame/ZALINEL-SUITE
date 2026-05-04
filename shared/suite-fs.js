(function(global){
  'use strict';

  var DB_NAME = 'zalinel-suite-fs';
  var STORE_NAME = 'kv';
  var ROOT_KEY = 'suiteRootHandle';
  var META_KEY = 'suiteRootMeta';

  function supportsFileAccess(){
    return !!global.showDirectoryPicker && !!global.indexedDB;
  }

  function openDb(){
    return new Promise(function(resolve, reject){
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function(){
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ reject(req.error); };
    });
  }

  function dbGet(key){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE_NAME, 'readonly');
        var req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = function(){ resolve(req.result || null); };
        req.onerror = function(){ reject(req.error); };
      });
    });
  }

  function dbPut(key, value){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = function(){ resolve(); };
        tx.onerror = function(){ reject(tx.error); };
      });
    });
  }

  async function queryPermission(handle, mode){
    if (!handle || !handle.queryPermission) return 'denied';
    try {
      return await handle.queryPermission({ mode: mode || 'read' });
    } catch (_err) {
      return 'denied';
    }
  }

  async function ensurePermission(handle, mode){
    if (!handle || !handle.queryPermission) return false;
    var current = await queryPermission(handle, mode);
    if (current === 'granted') return true;
    try {
      return (await handle.requestPermission({ mode: mode || 'read' })) === 'granted';
    } catch (_err) {
      return false;
    }
  }

  async function saveRootHandle(handle){
    if (!handle) return false;
    await dbPut(ROOT_KEY, handle);
    await dbPut(META_KEY, {
      linked_at: new Date().toISOString(),
      root_name: handle.name || 'ZALINEL SUITE'
    });
    return true;
  }

  async function getRootHandle(options){
    var opts = options || {};
    if (!supportsFileAccess()) return null;
    var handle = await dbGet(ROOT_KEY);
    if (!handle && opts.promptRoot) {
      handle = await pickRootDirectory(opts.mode || 'read');
    }
    if (!handle) return null;
    if (opts.verify !== false) {
      var ok = await ensurePermission(handle, opts.mode || 'read');
      if (!ok) return null;
    }
    return handle;
  }

  async function pickRootDirectory(mode){
    if (!supportsFileAccess()) return null;
    var handle = await global.showDirectoryPicker({
      id: 'zalinel-suite-root',
      mode: mode === 'readwrite' ? 'readwrite' : 'read',
      startIn: 'documents'
    });
    await saveRootHandle(handle);
    return handle;
  }

  async function getDirectoryHandleSafe(parentHandle, name, create){
    if (!parentHandle || !name) return null;
    try {
      return await parentHandle.getDirectoryHandle(name, { create: !!create });
    } catch (_err) {
      return null;
    }
  }

  async function getDirectoryByPath(rootHandle, segments, options){
    var opts = options || {};
    var current = rootHandle;
    for (var i = 0; i < segments.length; i++) {
      current = await getDirectoryHandleSafe(current, segments[i], opts.create === true);
      if (!current) return null;
    }
    return current;
  }

  async function getDataDirectoryHandle(section, options){
    var opts = options || {};
    var root = await getRootHandle({
      promptRoot: !!opts.promptRoot,
      mode: opts.mode || 'read',
      verify: opts.verify !== false
    });
    if (!root) return null;
    return getDirectoryByPath(root, ['data', section], { create: !!opts.create });
  }

  async function getSuiteStatus(){
    if (!supportsFileAccess()) {
      return {
        supported: false,
        linked: false,
        permission: 'unavailable',
        root_name: '',
        linked_at: '',
        paths: { data:false, produccion:false, bitacora:false, procedimientos:false }
      };
    }
    var meta = await dbGet(META_KEY) || {};
    var handle = await dbGet(ROOT_KEY);
    if (!handle) {
      return {
        supported: true,
        linked: false,
        permission: 'missing',
        root_name: meta.root_name || '',
        linked_at: meta.linked_at || '',
        paths: { data:false, produccion:false, bitacora:false, procedimientos:false }
      };
    }
    var permission = await queryPermission(handle, 'readwrite');
    var dataHandle = await getDirectoryHandleSafe(handle, 'data', false);
    var produccion = dataHandle ? await getDirectoryHandleSafe(dataHandle, 'produccion', false) : null;
    var bitacora = dataHandle ? await getDirectoryHandleSafe(dataHandle, 'bitacora', false) : null;
    var procedimientos = dataHandle ? await getDirectoryHandleSafe(dataHandle, 'procedimientos', false) : null;
    return {
      supported: true,
      linked: true,
      permission: permission,
      root_name: handle.name || meta.root_name || 'ZALINEL SUITE',
      linked_at: meta.linked_at || '',
      paths: {
        data: !!dataHandle,
        produccion: !!produccion,
        bitacora: !!bitacora,
        procedimientos: !!procedimientos
      }
    };
  }

  global.ZalinelSuiteFS = {
    supportsFileAccess: supportsFileAccess,
    ensurePermission: ensurePermission,
    queryPermission: queryPermission,
    saveRootHandle: saveRootHandle,
    getRootHandle: getRootHandle,
    pickRootDirectory: pickRootDirectory,
    getDirectoryByPath: getDirectoryByPath,
    getDataDirectoryHandle: getDataDirectoryHandle,
    getSuiteStatus: getSuiteStatus
  };
})(window);
