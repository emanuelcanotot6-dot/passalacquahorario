import type { Dispatch, SetStateAction } from 'react'

export type View = 'horario' | 'docentes' | 'ausencias' | 'preceptores' | 'paro' | 'suplencias'
export type Status = 'Titular' | 'Provisional' | 'Titular Interino'
export type Attendance = 'normal' | 'paro' | 'licencia' | 'no_contesta'
export type CoberturaStatus = 'Cubierto por Decreto' | 'Sin cubrir'
export type Filtro = 'Todos' | 'Teoría' | 'Taller'

export type Block = {
  id: string
  curso: string
  turno: 'Teoría' | 'Taller'
  tipo: 'Teoría' | 'Taller' | 'Recreo'
  dia: string
  horario: string
  materia: string
  docente: string
  situacionRevista: Status
  suplente?: string
  grupo?: string
}

export type AusenciaRecord = {
  id: string
  curso: string
  mes: string
  fecha: string
  materia: string
  docenteAusente: string
  estadoCobertura: CoberturaStatus
  docenteDecreto: string
}

export type PreceptorAssignment = {
  curso: string
  preceptorTitular: string
  preceptorSuplente: string
}

export type ParoRecord = {
  id: string
  fecha: string
  curso: string
  horario: string
  materia: string
  docente: string
  estadoParo: Attendance
  observaciones?: string
  tipoPersonal: 'docente' | 'preceptor'
  grupo?: string
}

export type SuplenciaRecord = {
  id: string
  fecha: string
  curso: string
  materia: string
  titular: string
  suplente: string
  accion: 'Alta' | 'Baja'
}

export type Setter<T> = Dispatch<SetStateAction<T>>
export type SetDirty = Setter<number>

export const logo = '/logo.webp'
export const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']
export const courses = ['1°1°', '1°2°', '1°3°', '1°4°', '1°5°', '1°6°', '2°1°', '2°2°', '2°3°', '2°4°', '2°5°', '2°6°', '3°1°', '3°2°', '3°3°', '3°4°', '3°5°', '3°6°', '4°1°', '4°2°', '4°3°', '4°4°', '4°5°', '5°1°', '5°2°', '5°3°', '5°6°', '5°7°', '6°1°', '6°2°', '6°3°', '6°6°', '6°7°', '7°1°', '7°2°', '7°3°', '7°6°', '7°7°']

export const statusStyle: Record<Status, string> = { Titular: 'text-[#0052cc]', Provisional: 'text-[#cc0000]', 'Titular Interino': 'text-slate-900' }

/** Fecha local de hoy en formato AAAA-MM-DD (sin el corrimiento de zona horaria de toISOString). */
export function hoyLocal(): string {
  const tzOffset = new Date().getTimezoneOffset() * 60000
  return new Date(Date.now() - tzOffset).toISOString().split('T')[0]
}

/** Quita los símbolos de grado para nombres de archivo: "1°1°" → "11". */
export function cursoArchivo(curso: string): string {
  return curso.replace(/°/g, '')
}

/**
 * Reconoce horarios escritos de muchas formas:
 * "07:40–08:40", "7:40 - 8:40", "07.40 a 08.40", "7h40-8h40", "07:40 hs - 08:40 hs", "07:40—08:40", "0740-0840".
 */
const patronHorario = /(\d{1,2})\s*[:.h]?\s*(\d{2})\s*(?:hs?\.?)?\s*(?:-|–|—|a|al|hasta)\s*(\d{1,2})\s*[:.h]?\s*(\d{2})\s*(?:hs?\.?)?/i

export function timeToMins(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** Devuelve [inicio, fin] normalizados a HH:MM, o null si el horario no se puede leer o no es válido. */
export function rangoHorario(horario: string): [string, string] | null {
  const m = (horario || '').match(patronHorario)
  if (!m) return null
  const [h1, m1, h2, m2] = [m[1], m[2], m[3], m[4]].map(Number)
  if (h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59) return null
  const ini = `${String(h1).padStart(2, '0')}:${String(m1).padStart(2, '0')}`
  const fin = `${String(h2).padStart(2, '0')}:${String(m2).padStart(2, '0')}`
  if (timeToMins(fin) <= timeToMins(ini)) return null
  return [ini, fin]
}

/** Escribe el horario siempre igual: "07:40–08:40". Devuelve null si no se entiende. */
export function normalizarHorario(horario: string): string | null {
  const r = rangoHorario(horario)
  return r ? `${r[0]}–${r[1]}` : null
}

/** ¿Se superponen dos rangos [inicio, fin]? */
export function seSuperponen(a: [string, string], b: [string, string]): boolean {
  return timeToMins(a[0]) < timeToMins(b[1]) && timeToMins(b[0]) < timeToMins(a[1])
}

/** Mismo curso, materia, docente y grupo: los bloques "hermanos" comparten suplente. */
export function mismoCargo(a: Block, b: Block): boolean {
  return a.curso === b.curso && a.materia === b.materia && a.docente === b.docente && (a.grupo || '') === (b.grupo || '')
}

/** Quita espacios de más: "  perez   juan " → "perez juan". */
export function limpiarNombre(s?: string): string {
  return (s || '').trim().replace(/\s+/g, ' ')
}

/** Valores que se guardan en campos de docente pero no son personas. */
export function esNombreDocente(s?: string): boolean {
  const n = limpiarNombre(s).toUpperCase()
  return n !== '' && n !== 'SIN CUBRIR' && n !== 'CUBIERTO'
}
