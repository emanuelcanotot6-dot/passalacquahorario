/**
 * API de la app de horarios · E.E.S.T. N° 6
 * - doGet: devuelve todos los datos de la planilla en JSON.
 * - doPost: reemplaza los datos con lo que envía la app (con bloqueo y validación).
 */

// ⚠️ REVISÁ QUE ESTOS NOMBRES SEAN IGUALES A LAS PESTAÑAS DE TU PLANILLA
const HOJAS = {
  rows: 'DATA_CON_SITUACION',
  preceptores: 'PRECEPTORES',
  paroHistorial: 'RELEVAMIENTO_PARO',
  ausencias: 'AUSENCIAS_HISTORICO',
  historialSuplencias: 'HISTORIAL_SUPLENCIAS',
};

// Columnas que usa la app en cada hoja (y otros nombres de encabezado que también se aceptan)
const CAMPOS = {
  rows: ['id', 'curso', 'turno', 'tipo', 'dia', 'horario', 'materia', 'docente', 'situacionRevista', 'suplente', 'grupo'],
  preceptores: ['curso', 'preceptorTitular', 'preceptorSuplente'],
  paroHistorial: ['id', 'fecha', 'curso', 'horario', 'materia', 'docente', 'estadoParo', 'observaciones', 'tipoPersonal', 'grupo'],
  ausencias: ['id', 'curso', 'mes', 'fecha', 'materia', 'docenteAusente', 'estadoCobertura', 'docenteDecreto'],
  historialSuplencias: ['id', 'fecha', 'curso', 'materia', 'titular', 'suplente', 'accion'],
};
const ALIAS = {
  fechahorario: 'fecha',
  pfcubrepordecretoobservacion: 'docenteDecreto',
};

/** "Situación Revista" → "situacionrevista" */
function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Devuelve el campo de la app que corresponde a un encabezado de la planilla, o null. */
function campoDeEncabezado_(clave, encabezado) {
  const n = norm_(encabezado);
  if (!n) return null;
  const campo = CAMPOS[clave].find(function (c) { return norm_(c) === n; });
  if (campo) return campo;
  const alias = ALIAS[n];
  return alias && CAMPOS[clave].indexOf(alias) !== -1 ? alias : null;
}

function valorSalida_(v, tz) {
  if (v instanceof Date) {
    // Las horas sueltas que Sheets convirtió en fecha vienen con año 1899
    return v.getFullYear() < 1901 ? Utilities.formatDate(v, tz, 'HH:mm') : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  return v;
}

// ─────────────────────────── LECTURA ───────────────────────────
function doGet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tz = ss.getSpreadsheetTimeZone();
  const salida = {};
  Object.keys(HOJAS).forEach(function (clave) {
    const hoja = ss.getSheetByName(HOJAS[clave]);
    if (!hoja || hoja.getLastRow() < 1) { salida[clave] = []; return; }
    const valores = hoja.getDataRange().getValues();
    const encabezados = valores.shift();
    const nombres = encabezados.map(function (h) { return campoDeEncabezado_(clave, h) || String(h).trim(); });
    salida[clave] = valores
      .filter(function (fila) { return fila.some(function (c) { return c !== '' && c !== null; }); })
      .map(function (fila) {
        const obj = {};
        nombres.forEach(function (nombre, i) { if (nombre) obj[nombre] = valorSalida_(fila[i], tz); });
        return obj;
      });
  });
  // La app espera el horario en "blocks" (igual que el script anterior)
  salida.blocks = salida.rows;
  delete salida.rows;
  return respuestaJson_(salida);
}

// ─────────────────────────── GUARDADO ───────────────────────────
function doPost(e) {
  let datos;
  try {
    datos = JSON.parse(e.postData.contents);
  } catch (err) {
    return respuestaJson_({ ok: false, error: 'datos inválidos' });
  }

  // 1) Nunca aceptar un horario vacío (evita borrar la base por error)
  if (!Array.isArray(datos.rows) || datos.rows.length === 0) {
    return respuestaJson_({ ok: false, error: 'el horario llegó vacío' });
  }

  // 2) Un guardado a la vez
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return respuestaJson_({ ok: false, error: 'otra persona está guardando, probá de nuevo' });
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    Object.keys(HOJAS).forEach(function (claveHoja) {
      if (Array.isArray(datos[claveHoja])) escribirHoja_(ss, claveHoja, datos[claveHoja]);
    });
    SpreadsheetApp.flush();
    return respuestaJson_({ ok: true });
  } catch (err) {
    return respuestaJson_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** Reemplaza los datos de una hoja respetando sus encabezados y el orden de sus columnas. */
function escribirHoja_(ss, clave, objetos) {
  const hoja = ss.getSheetByName(HOJAS[clave]) || ss.insertSheet(HOJAS[clave]);
  const ultimaCol = hoja.getLastColumn();
  let encabezados = ultimaCol > 0 ? hoja.getRange(1, 1, 1, ultimaCol).getValues()[0] : [];
  while (encabezados.length && String(encabezados[encabezados.length - 1]).trim() === '') encabezados.pop();

  // Agregar al final las columnas de la app que todavía no existen en la hoja
  const presentes = encabezados.map(function (h) { return campoDeEncabezado_(clave, h); });
  CAMPOS[clave].forEach(function (campo) {
    if (presentes.indexOf(campo) === -1) { encabezados.push(campo); presentes.push(campo); }
  });

  const filas = objetos.map(function (o) {
    return presentes.map(function (campo) {
      const v = campo ? o[campo] : '';
      return v === undefined || v === null ? '' : String(v);
    });
  });

  // Borrar datos viejos (no el encabezado) y escribir los nuevos como texto plano
  const ultimaFila = hoja.getLastRow();
  if (ultimaFila > 1) hoja.getRange(2, 1, ultimaFila - 1, Math.max(hoja.getLastColumn(), encabezados.length)).clearContent();
  hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados]);
  if (filas.length) {
    const rango = hoja.getRange(2, 1, filas.length, encabezados.length);
    rango.setNumberFormat('@');
    rango.setValues(filas);
  }
}

function respuestaJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
