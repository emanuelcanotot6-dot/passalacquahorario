// Comunicación con la planilla de Google (Apps Script).
import type { AusenciaRecord, Block, CoberturaStatus, Attendance, ParoRecord, PreceptorAssignment, Status, SuplenciaRecord } from './horario'

export const spreadsheetApi =
  process.env.NEXT_PUBLIC_SHEET_API_URL ||
  'https://script.google.com/macros/s/AKfycbyb5ti3RFJZ2udYly76gcACUsY6oKAEFY75pS4EBT8SzaffDFpsG8bK3LzKXLRvoKN3/exec'

export type Datos = {
  blocks: Block[] | null
  ausencias: AusenciaRecord[] | null
  preceptores: PreceptorAssignment[] | null
  paroHistorial: ParoRecord[] | null
  historialSuplencias: SuplenciaRecord[] | null
}

export type Lectura = { datos: Datos; cantidadFilas: number | null; huella: string }

type Fila = Record<string, unknown>

/** Huella corta del contenido de la planilla, para saber si alguien la cambió. */
function huellaDe(texto: string): string {
  let h1 = 0x811c9dc5, h2 = 0
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 16777619)
    h2 = (Math.imul(h2, 31) + c) | 0
  }
  return `${texto.length}-${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`
}

/** Lee una columna probando varios nombres posibles, sin importar mayúsculas. */
function read(row: unknown, ...keys: string[]): unknown {
  const lowerRow = Object.fromEntries(Object.entries((row as Fila) || {}).map(([k, v]) => [k.toLowerCase().trim(), v]))
  const found = keys.find((key) => lowerRow[key.toLowerCase().trim()] !== undefined && lowerRow[key.toLowerCase().trim()] !== '')
  return found ? lowerRow[found.toLowerCase().trim()] : ''
}

const str = (v: unknown) => String(v || '').trim()

function parseDate(val: unknown): string {
  const s = String(val || '')
  if (!s || s === 'undefined') return new Date().toISOString().split('T')[0]
  return s.split('T')[0].split(' ')[0]
}

export function normalizar(payload: unknown): { datos: Datos; cantidadFilas: number | null } {
  const p = (payload ?? {}) as Fila
  const rows = Array.isArray(payload) ? payload : (p.data ?? p.rows ?? p.blocks ?? p.values)
  const datos: Datos = { blocks: null, ausencias: null, preceptores: null, paroHistorial: null, historialSuplencias: null }

  if (Array.isArray(rows) && rows.length) {
    datos.blocks = rows.map((row: unknown, index: number): Block => {
      const doc = str(read(row, 'docente', 'Docente'))
      let sit = str(read(row, 'situacionRevista', 'Situación Revista', 'Situacion Revista'))
      if (!sit) sit = doc.toUpperCase().includes('TI 2026') ? 'Titular Interino' : 'Titular'
      return {
        id: String(read(row, 'id', 'ID') || index + 1),
        curso: String(read(row, 'curso', 'Curso') || (index === 0 ? '1°1°' : '')).trim(),
        turno: (read(row, 'turno', 'Turno') || 'Teoría') as Block['turno'],
        tipo: (read(row, 'tipo', 'Tipo') || 'Teoría') as Block['tipo'],
        dia: str(read(row, 'dia', 'Día', 'Dia')),
        horario: str(read(row, 'horario', 'Horario')),
        materia: String(read(row, 'materia', 'Materia') || ''),
        docente: doc,
        situacionRevista: sit as Status,
        suplente: str(read(row, 'suplente', 'Suplente')),
        grupo: str(read(row, 'grupo', 'Grupo')),
      }
    })
  }

  if (Array.isArray(p.ausencias)) {
    datos.ausencias = p.ausencias.map((a: unknown, index: number): AusenciaRecord => ({
      id: String(read(a, 'id', 'ID') || `AUS-${index + 1}`),
      curso: String(read(a, 'curso', 'Curso') || '1°1°').trim(),
      mes: String(read(a, 'mes', 'Mes') || 'Octubre').trim(),
      fecha: parseDate(read(a, 'fecha', 'Fecha', 'Fecha / Horario')),
      materia: str(read(a, 'materia', 'Materia')),
      docenteAusente: str(read(a, 'docenteAusente', 'Docente Ausente', 'docente')),
      estadoCobertura: (read(a, 'estadoCobertura', 'Estado Cobertura') || 'Sin cubrir') as CoberturaStatus,
      docenteDecreto: String(read(a, 'docenteDecreto', 'Docente Decreto', 'PF Cubre por Decreto / Observación') || 'Sin cubrir').trim(),
    }))
  }

  if (Array.isArray(p.preceptores)) {
    const normPrec = p.preceptores.map((x: unknown): PreceptorAssignment => ({
      curso: str(read(x, 'curso', 'Curso')),
      preceptorTitular: str(read(x, 'preceptorTitular', 'Preceptor Titular')),
      preceptorSuplente: str(read(x, 'preceptorSuplente', 'Preceptor Suplente')),
    }))
    if (normPrec.some((x) => x.preceptorTitular || x.preceptorSuplente)) datos.preceptores = normPrec
  }

  if (Array.isArray(p.paroHistorial)) {
    datos.paroHistorial = p.paroHistorial.map((x: unknown, index: number): ParoRecord => ({
      id: String(read(x, 'id', 'ID') || `PARO-${index + 1}`),
      fecha: parseDate(read(x, 'fecha', 'Fecha')),
      curso: str(read(x, 'curso', 'Curso')),
      horario: str(read(x, 'horario', 'Horario')),
      materia: str(read(x, 'materia', 'Materia')),
      docente: str(read(x, 'docente', 'Docente')),
      estadoParo: (read(x, 'estadoParo', 'Estado Paro') || 'normal') as Attendance,
      observaciones: str(read(x, 'observaciones', 'Observaciones')),
      tipoPersonal: (read(x, 'tipoPersonal', 'Tipo Personal') || 'docente') as ParoRecord['tipoPersonal'],
      grupo: str(read(x, 'grupo', 'Grupo')),
    }))
  }

  if (Array.isArray(p.historialSuplencias)) {
    datos.historialSuplencias = p.historialSuplencias.map((s: unknown, index: number): SuplenciaRecord => ({
      id: String(read(s, 'id', 'ID') || `HS-${index + 1}`),
      fecha: parseDate(read(s, 'fecha', 'Fecha')),
      curso: str(read(s, 'curso', 'Curso')),
      materia: str(read(s, 'materia', 'Materia')),
      titular: str(read(s, 'titular', 'Titular')),
      suplente: str(read(s, 'suplente', 'Suplente')),
      accion: (read(s, 'accion', 'Acción', 'Accion') || 'Alta') as SuplenciaRecord['accion'],
    }))
  }

  return { datos, cantidadFilas: Array.isArray(rows) ? rows.length : null }
}

export async function leerPlanilla(): Promise<Lectura> {
  const response = await fetch(spreadsheetApi, { cache: 'no-store' })
  if (!response.ok) throw new Error('No se pudo leer la planilla')
  const texto = await response.text()
  return { ...normalizar(JSON.parse(texto)), huella: huellaDe(texto) }
}

export type Envio = {
  rows: Block[]
  ausencias: AusenciaRecord[]
  preceptores: PreceptorAssignment[]
  paroHistorial: ParoRecord[]
  historialSuplencias: SuplenciaRecord[]
}

export type ResultadoGuardado =
  | { ok: true; lectura: Lectura }
  | { ok: false; motivo: 'clave' | 'error' | 'no_verificado'; detalle?: string }

/**
 * Envía todo a la planilla y después la vuelve a leer para confirmar que se guardó de verdad.
 * Se manda como text/plain (sin `no-cors`) para poder leer la respuesta del Apps Script
 * cuando este devuelve JSON (ver docs/apps-script.md).
 */
export async function guardarPlanilla(envio: Envio, clave: string | null): Promise<ResultadoGuardado> {
  let respuesta: unknown = null
  try {
    const r = await fetch(spreadsheetApi, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'replace', ...envio, ...(clave ? { clave } : {}) }),
    })
    const texto = await r.text()
    try { respuesta = JSON.parse(texto) } catch { respuesta = null }
  } catch {
    // Si el Apps Script todavía no devuelve JSON, el navegador no deja leer la respuesta.
    // El envío igual pudo haber llegado: lo comprobamos releyendo la planilla.
  }

  const res = respuesta as { ok?: boolean; error?: string } | null
  if (res && (res.ok === false || res.error)) {
    return { ok: false, motivo: res.error === 'clave' ? 'clave' : 'error', detalle: res.error }
  }

  try {
    const lectura = await leerPlanilla()
    const d = lectura.datos
    const coincide =
      (d.blocks?.length ?? 0) === envio.rows.length &&
      (d.ausencias === null || d.ausencias.length === envio.ausencias.length) &&
      (d.historialSuplencias === null || d.historialSuplencias.length === envio.historialSuplencias.length) &&
      (d.paroHistorial === null || d.paroHistorial.length === envio.paroHistorial.length)
    if (res?.ok === true || coincide) return { ok: true, lectura }
    return { ok: false, motivo: 'no_verificado' }
  } catch {
    return { ok: false, motivo: 'no_verificado' }
  }
}
