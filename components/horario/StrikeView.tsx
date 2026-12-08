'use client'

import { useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Image as ImageIcon, ListFilter, ShieldCheck, UserCheck, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Stat } from './comunes'
import { type Attendance, type Block, type ParoRecord, type PreceptorAssignment, type SetDirty, type Setter, courses, hoyLocal, logo } from '@/lib/horario'
import { descargarExcel, descargarPng, type Celda } from '@/lib/exportar'

type Props = {
  dayBlocks: Block[]
  paroHistorial: ParoRecord[]
  setParoHistorial: Setter<ParoRecord[]>
  setDirty: SetDirty
  preceptores: PreceptorAssignment[]
}

const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const claveDocente = (curso: string, horario: string, materia: string, grupo?: string) => `${curso}|${horario}|${materia}|${grupo || ''}`
const nuevoId = (prefijo: string) => `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

const estados: { valor: Attendance; texto: string; activo: string }[] = [
  { valor: 'normal', texto: 'Normal', activo: 'bg-green-100 text-green-700 ring-2 ring-green-500 shadow-sm' },
  { valor: 'paro', texto: 'Hizo Paro', activo: 'bg-red-100 text-red-700 ring-2 ring-red-500 shadow-sm' },
  { valor: 'licencia', texto: 'Licencia', activo: 'bg-amber-100 text-amber-700 ring-2 ring-amber-500 shadow-sm' },
  { valor: 'no_contesta', texto: 'No Contesta', activo: 'bg-slate-700 text-white ring-2 ring-slate-900 shadow-sm' },
]
const textoImpreso: Record<Attendance, string> = { normal: '✅ Normal', paro: '🛑 Hizo Paro', licencia: '⚠️ Licencia', no_contesta: '❓ No Contesta' }

function BotonesEstado({ actual, onCambiar }: { actual: Attendance; onCambiar: (e: Attendance) => void }) {
  return <>
    <div className="flex gap-1 print:hidden">
      {estados.map((e) => (
        <button key={e.valor} type="button" onClick={() => onCambiar(e.valor)} className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${actual === e.valor ? e.activo : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>{e.texto}</button>
      ))}
    </div>
    <div className="hidden print:block font-bold">{textoImpreso[actual]}</div>
  </>
}

export default function StrikeView({ dayBlocks, paroHistorial, setParoHistorial, setDirty, preceptores }: Props) {
  const paroRef = useRef<HTMLDivElement>(null)
  const [downloadingImg, setDownloadingImg] = useState(false)
  const [date, setDate] = useState(hoyLocal)
  const [cursoFiltro, setCursoFiltro] = useState('Todos')

  const nombreDiaSemana = dayNames[new Date(date + 'T00:00:00').getDay()] || 'Lunes'
  const esFinDeSemana = nombreDiaSemana === 'Domingo' || nombreDiaSemana === 'Sábado'

  const bloquesDelDia = useMemo(() => {
    if (esFinDeSemana) return []
    return dayBlocks.filter((b) => b.dia === nombreDiaSemana && (cursoFiltro === 'Todos' || b.curso === cursoFiltro))
  }, [dayBlocks, cursoFiltro, nombreDiaSemana, esFinDeSemana])

  const preceptoresDelDia = useMemo(() => {
    if (esFinDeSemana) return []
    return cursoFiltro === 'Todos' ? preceptores : preceptores.filter((p) => p.curso === cursoFiltro)
  }, [preceptores, cursoFiltro, esFinDeSemana])

  // Índices de los registros de la fecha elegida, para no recorrer todo el historial en cada fila.
  const { regDocentes, regPreceptores } = useMemo(() => {
    const regDocentes = new Map<string, ParoRecord>()
    const regPreceptores = new Map<string, ParoRecord>()
    for (const p of paroHistorial) {
      if (p.fecha !== date) continue
      if (p.tipoPersonal === 'preceptor') { if (!regPreceptores.has(p.curso)) regPreceptores.set(p.curso, p) }
      else {
        const k = claveDocente(p.curso, p.horario, p.materia, p.grupo)
        if (!regDocentes.has(k)) regDocentes.set(k, p)
      }
    }
    return { regDocentes, regPreceptores }
  }, [paroHistorial, date])

  const regDe = (b: Block) => regDocentes.get(claveDocente(b.curso, b.horario, b.materia, b.grupo))

  function guardarRegistro(existente: ParoRecord | undefined, nuevo: ParoRecord) {
    setParoHistorial((prev) => existente ? prev.map((p) => p === existente ? nuevo : p) : [nuevo, ...prev])
    setDirty((n) => n + 1)
  }

  function cambiarEstadoDocente(b: Block, estado: Attendance, obs?: string) {
    const existente = regDe(b)
    guardarRegistro(existente, {
      id: existente?.id ?? nuevoId('PARO-D'),
      fecha: date, curso: b.curso, horario: b.horario, materia: b.materia,
      docente: b.suplente || b.docente, estadoParo: estado,
      observaciones: obs ?? existente?.observaciones ?? '',
      tipoPersonal: 'docente', grupo: b.grupo || '',
    })
  }

  function cambiarEstadoPreceptor(p: PreceptorAssignment, estado: Attendance, obs?: string) {
    const existente = regPreceptores.get(p.curso)
    guardarRegistro(existente, {
      id: existente?.id ?? nuevoId('PARO-P'),
      fecha: date, curso: p.curso, horario: 'Jornada Completa', materia: 'Preceptoría',
      docente: p.preceptorTitular || 'Preceptor sin nombre', estadoParo: estado,
      observaciones: obs ?? existente?.observaciones ?? '',
      tipoPersonal: 'preceptor',
    })
  }

  const sufijo = cursoFiltro !== 'Todos' ? '-' + cursoFiltro : ''

  async function descargarExcelParo() {
    const filas: Celda[][] = [
      ['E.E.S.T. N° 6 - BANFIELD'], [`REGISTRO DE PARO / ASISTENCIA - Fecha: ${date} (${nombreDiaSemana})`], [`Curso filtrado: ${cursoFiltro}`], [''],
    ]
    if (!esFinDeSemana && preceptoresDelDia.length > 0) {
      filas.push(['PRECEPTORES'], ['Curso / División', 'Preceptor Titular', 'Estado', 'Observaciones'])
      preceptoresDelDia.forEach((p) => {
        const reg = regPreceptores.get(p.curso)
        filas.push([p.curso, p.preceptorTitular || 'Sin asignar', reg?.estadoParo || 'normal', reg?.observaciones || ''])
      })
      filas.push([''])
    }
    filas.push(['DOCENTES'], ['Curso / Grupo', 'Horario', 'Materia', 'Docente de turno', 'Estado', 'Observaciones'])
    bloquesDelDia.forEach((b) => {
      const reg = regDe(b)
      filas.push([`${b.curso}${b.grupo ? ' [' + b.grupo + ']' : ''}`, b.horario, b.materia, b.suplente || b.docente, reg?.estadoParo || 'normal', reg?.observaciones || ''])
    })
    await descargarExcel(`registro-paro-${date}${sufijo}.xlsx`, [{ nombre: `Paro_${date}`, filas, anchos: [15, 15, 30, 30, 15, 40] }])
  }

  async function descargarImagenParo() {
    if (!paroRef.current) return
    setDownloadingImg(true)
    try { await descargarPng(paroRef.current, `registro-paro-${date}${sufijo}.png`) }
    catch { alert('No se pudo generar la imagen.') }
    finally { setDownloadingImg(false) }
  }

  const totalDocentesParo = bloquesDelDia.filter((b) => regDe(b)?.estadoParo === 'paro').length
  const totalPreceptoresParo = preceptoresDelDia.filter((p) => regPreceptores.get(p.curso)?.estadoParo === 'paro').length

  return <div className="flex flex-col gap-6">
    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 rounded-2xl border border-[#d7e8c9] bg-white/90 backdrop-blur-sm p-3 shadow-sm print:hidden">
      <label className="flex items-center gap-2 text-sm font-bold">Fecha <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#0b5c46]" /></label>
      <span className="rounded-full bg-[#0b5c46] text-white px-3 py-2 text-sm font-bold shadow-md">{nombreDiaSemana}</span>
      <label className="flex items-center gap-2 text-sm font-bold ml-0 sm:ml-4">Curso
        <select value={cursoFiltro} onChange={(e) => setCursoFiltro(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-[#0b5c46]">
          <option value="Todos">Todos los cursos</option>
          {courses.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2 sm:ml-auto w-full sm:w-auto">
        <Button variant="outline" className="flex-1 sm:flex-none border-blue-600 text-blue-700 hover:bg-blue-50 bg-white/80" onClick={descargarExcelParo}><FileSpreadsheet className="size-4 mr-1" /> Excel Paro</Button>
        <Button variant="outline" className="flex-1 sm:flex-none border-purple-600 text-purple-700 hover:bg-purple-50 bg-white/80" onClick={descargarImagenParo} disabled={downloadingImg}><ImageIcon className="size-4 mr-1" /> {downloadingImg ? 'Generando...' : 'Descargar Imagen (PNG)'}</Button>
      </div>
    </div>

    <div ref={paroRef} className="flex flex-col gap-4 p-4 sm:p-6 rounded-2xl border border-slate-200 bg-white shadow-xl print:p-0 print:border-none print:shadow-none relative overflow-hidden">
      <div className="relative z-10 flex items-center justify-between border-b border-[#0b5c46]/20 pb-4">
        <div className="flex items-center gap-4">
          <img src={logo} alt="Escudo E.E.S.T. N° 6" width={64} height={64} className="size-14 sm:size-16 object-contain drop-shadow-md" />
          <div>
            <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-[#0b5c46]">E.E.S.T. N° 6 · Banfield</div>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Registro de Paro y Asistencia</h3>
            <p className="text-sm font-bold text-[#0b5c46] mt-0.5">{date} ({nombreDiaSemana})</p>
          </div>
        </div>
        <div className="text-right text-xs font-semibold text-slate-700 bg-slate-50 p-2 rounded-xl border border-slate-100">
          <div>Curso filtrado: <strong className="text-slate-900 text-sm block">{cursoFiltro}</strong></div>
        </div>
      </div>

      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
        <Stat label={`Docentes con clase este ${nombreDiaSemana}`} value={bloquesDelDia.length} icon={<ListFilter />} />
        <Stat label="Paros de Docentes" value={totalDocentesParo} icon={<ShieldCheck />} />
        <Stat label="Paros de Preceptores" value={totalPreceptoresParo} icon={<UserCheck />} />
      </div>

      {!esFinDeSemana && preceptoresDelDia.length > 0 && (
        <div className="relative z-10 overflow-hidden rounded-xl border border-[#0b5c46]/30 shadow-sm bg-white">
          <div className="border-b bg-[#0b5c46]/10 p-3"><h3 className="font-black text-sm text-[#0b5c46] flex items-center gap-2"><UserCheck className="size-4" /> Control de Preceptores</h3></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-[#0b5c46] text-xs uppercase tracking-wider text-white">
                <tr><th className="p-3">Curso / División</th><th>Preceptor Titular</th><th>Estado (¿Hizo Paro?)</th><th>Observaciones</th></tr>
              </thead>
              <tbody>
                {preceptoresDelDia.map((p) => {
                  const reg = regPreceptores.get(p.curso)
                  const estadoActual = reg?.estadoParo || 'normal'
                  return <tr key={p.curso} className="border-t border-slate-100 hover:bg-[#f4faed] transition">
                    <td className="p-3 font-black text-lg text-[#0b5c46]">{p.curso}</td>
                    <td className="font-bold text-slate-800 uppercase">{p.preceptorTitular || <span className="text-slate-400 font-normal">Sin asignar</span>} {p.preceptorSuplente && <span className="block text-xs font-normal text-slate-500">Suplente: {p.preceptorSuplente}</span>}</td>
                    <td><BotonesEstado actual={estadoActual} onCambiar={(e) => cambiarEstadoPreceptor(p, e)} /></td>
                    <td className="p-2"><input value={reg?.observaciones || ''} onChange={(e) => cambiarEstadoPreceptor(p, estadoActual, e.target.value)} placeholder="Observación preceptor..." className="w-full min-w-40 rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#0b5c46]" /></td>
                  </tr>
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="relative z-10 overflow-hidden rounded-xl border border-[#0b5c46]/30 shadow-sm bg-white">
        <div className="border-b bg-[#0b5c46]/10 p-3"><h3 className="font-black text-sm text-[#0b5c46] flex items-center gap-2"><Users className="size-4" /> Registro de Paro Docente</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#0b5c46] text-xs uppercase tracking-wider text-white">
              <tr><th className="p-3">Curso / horario</th><th>Materia</th><th>Docente de turno</th><th>Estado (¿Hizo Paro?)</th><th>Observaciones</th></tr>
            </thead>
            <tbody>
              {esFinDeSemana ? (
                <tr><td colSpan={5} className="p-6 text-center text-slate-400 font-semibold">Los fines de semana no hay actividad escolar programada.</td></tr>
              ) : bloquesDelDia.length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-slate-400 font-semibold">No hay docentes programados para este día con los filtros seleccionados.</td></tr>
              ) : (
                bloquesDelDia.map((b) => {
                  const reg = regDe(b)
                  const estadoActual = reg?.estadoParo || 'normal'
                  return <tr key={b.id + b.curso + (b.grupo || '')} className="border-t border-slate-100 hover:bg-[#f4faed] transition">
                    <td className="p-3 font-bold">{b.curso} {b.grupo && <span className="rounded bg-[#0b5c46] px-1.5 py-0.5 text-[9px] font-black text-white ml-1 shadow-sm uppercase">{b.grupo}</span>}<div className="font-mono text-xs font-bold text-slate-500 mt-0.5">{b.horario}</div></td>
                    <td className="font-bold text-[#1b5014]">{b.materia}</td>
                    <td>
                      <span className={`uppercase font-black ${b.suplente ? 'text-green-700' : 'text-slate-800'}`}>{b.suplente || b.docente}</span>
                      {b.suplente && <div className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">Titular: {b.docente}</div>}
                    </td>
                    <td><BotonesEstado actual={estadoActual} onCambiar={(e) => cambiarEstadoDocente(b, e)} /></td>
                    <td className="p-2"><input value={reg?.observaciones || ''} onChange={(e) => cambiarEstadoDocente(b, estadoActual, e.target.value)} placeholder="Observación..." className="w-full min-w-40 rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#0b5c46]" /></td>
                  </tr>
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
}
