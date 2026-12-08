'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowDownUp, CalendarDays, FileSpreadsheet, ListFilter, Search, ShieldAlert, ShieldCheck, Trash2, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Stat } from './comunes'
import { type AusenciaRecord, type Block, type CoberturaStatus, type SetDirty, type Setter, courses, hoyLocal } from '@/lib/horario'
import { descargarExcel, type Celda } from '@/lib/exportar'

type Props = {
  ausencias: AusenciaRecord[]
  setAusencias: Setter<AusenciaRecord[]>
  setDirty: SetDirty
  blocks: Block[]
}

const mesesNombres = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

export default function AusenciasView({ ausencias, setAusencias, setDirty, blocks }: Props) {
  const [cursoFiltro, setCursoFiltro] = useState('Todos')
  const [docenteFiltro, setDocenteFiltro] = useState('')
  const [modoFecha, setModoFecha] = useState<'todo' | 'rango'>('todo')
  const [fechaDesde, setFechaDesde] = useState(() => `${new Date().getFullYear()}-03-01`)
  const [fechaHasta, setFechaHasta] = useState(() => `${new Date().getFullYear()}-12-31`)

  const [viewMode, setViewMode] = useState<'lista' | 'calendario'>('lista')
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')
  const [calendarDate, setCalendarDate] = useState(() => new Date())

  const [cursoInput, setCursoInput] = useState(courses[0] || '1°1°')
  const [fechaInput, setFechaInput] = useState(hoyLocal)
  const [claseSeleccionada, setClaseSeleccionada] = useState<string>('manual')
  const [docenteInput, setDocenteInput] = useState('')
  const [materiaInput, setMateriaInput] = useState('')
  const [estadoCob, setEstadoCob] = useState<CoberturaStatus>('Sin cubrir')
  const [docenteDecreto, setDocenteDecreto] = useState('')

  const nombreDiaSemana = diasSemana[new Date(fechaInput + 'T00:00:00').getDay()] || 'Lunes'

  const opcionesDelDia = useMemo(
    () => blocks.filter((b) => b.curso === cursoInput && b.dia === nombreDiaSemana && b.tipo !== 'Recreo'),
    [blocks, cursoInput, nombreDiaSemana])

  useEffect(() => {
    if (claseSeleccionada === 'manual') return
    const block = blocks.find((b) => b.id === claseSeleccionada)
    if (block) {
      setDocenteInput(block.suplente || block.docente)
      setMateriaInput(block.materia)
    }
  }, [claseSeleccionada, blocks])

  const ausenciasFiltradas = useMemo(() => {
    const doc = docenteFiltro.toLowerCase()
    return ausencias.filter((a) => {
      const matchCurso = cursoFiltro === 'Todos' || a.curso === cursoFiltro
      const matchDocente = !doc || (a.docenteAusente || '').toLowerCase().includes(doc) || (a.docenteDecreto || '').toLowerCase().includes(doc)
      const matchFecha = modoFecha !== 'rango' || !a.fecha || (a.fecha >= fechaDesde && a.fecha <= fechaHasta)
      return matchCurso && matchDocente && matchFecha
    })
  }, [ausencias, cursoFiltro, docenteFiltro, modoFecha, fechaDesde, fechaHasta])

  const ausenciasParaTabla = useMemo(() => [...ausenciasFiltradas].sort((a, b) =>
    sortOrder === 'desc' ? (b.fecha || '').localeCompare(a.fecha || '') : (a.fecha || '').localeCompare(b.fecha || '')),
  [ausenciasFiltradas, sortOrder])

  const totalAusencias = ausenciasFiltradas.length
  const cubiertas = ausenciasFiltradas.filter((a) => a.estadoCobertura === 'Cubierto por Decreto').length

  function registrarAusencia(e: FormEvent) {
    e.preventDefault()
    if (!docenteInput || !cursoInput) return
    const mesNum = Number(fechaInput.slice(5, 7))
    const nueva: AusenciaRecord = {
      id: `AUS-${Date.now()}`,
      curso: cursoInput,
      mes: mesesNombres[mesNum - 1] || 'Octubre',
      fecha: fechaInput,
      materia: materiaInput || 'Materia general',
      docenteAusente: docenteInput.toUpperCase(),
      estadoCobertura: estadoCob,
      docenteDecreto: estadoCob === 'Cubierto por Decreto' ? (docenteDecreto.toUpperCase() || 'CUBIERTO') : 'Sin cubrir',
    }
    setAusencias((prev) => [nueva, ...prev])
    setDirty((n) => n + 1)
    setDocenteInput(''); setDocenteDecreto(''); setClaseSeleccionada('manual')
  }

  function borrarAusencia(a: AusenciaRecord) {
    if (!confirm(`¿Borrar la ausencia de ${a.docenteAusente} del ${a.fecha} (${a.curso})?`)) return
    setAusencias((prev) => prev.filter((x) => x !== a))
    setDirty((n) => n + 1)
  }

  async function descargarExcelAusencias() {
    if (ausenciasFiltradas.length === 0) {
      alert('No hay ausencias para exportar con los filtros actuales.')
      return
    }
    const ordenadas = [...ausenciasFiltradas].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
    const filas: Celda[][] = [['MATERIA', 'DOCENTE', 'DIA Y HORARIO', 'PF CUBRE POR DECRETO']]
    const combinar: string[] = []
    let mesActual = ''

    ordenadas.forEach((a) => {
      let fechaFormateada = a.fecha || ''
      let nombreMes = a.mes || ''
      const match = (a.fecha || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
      if (match) {
        const mesNum = parseInt(match[2], 10)
        fechaFormateada = `${parseInt(match[3], 10)}/${mesNum}`
        nombreMes = mesesNombres[mesNum - 1] || nombreMes
      }
      if (nombreMes && nombreMes !== mesActual) {
        mesActual = nombreMes
        filas.push([nombreMes, '', '', ''])
        combinar.push(`A${filas.length}:D${filas.length}`)
      }
      filas.push([a.materia || '', a.docenteAusente || '', fechaFormateada, a.docenteDecreto || a.estadoCobertura || ''])
    })

    const nombreHoja = cursoFiltro !== 'Todos' ? `Curso_${cursoFiltro.replace(/°/g, '_')}` : 'Ausencias'
    const sufijoArchivo = cursoFiltro !== 'Todos' ? `-${cursoFiltro.replace(/°/g, '')}` : ''
    await descargarExcel(`ausencias${sufijoArchivo}.xlsx`, [{ nombre: nombreHoja, filas, anchos: [28, 28, 16, 26], combinar }])
  }

  const calYear = calendarDate.getFullYear()
  const calMonth = calendarDate.getMonth()
  const monthNames = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE']
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()
  const firstDayRaw = new Date(calYear, calMonth, 1).getDay()
  const firstDay = firstDayRaw === 0 ? 6 : firstDayRaw - 1
  const hoy = hoyLocal()

  const porFecha = useMemo(() => {
    const mapa = new Map<string, AusenciaRecord[]>()
    if (viewMode !== 'calendario') return mapa
    for (const a of ausenciasFiltradas) {
      const lista = mapa.get(a.fecha)
      if (lista) lista.push(a); else mapa.set(a.fecha, [a])
    }
    return mapa
  }, [ausenciasFiltradas, viewMode])

  return <div className="flex flex-col gap-6">
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <Stat label="Ausencias en la selección" value={totalAusencias} icon={<UserX />} />
      <Stat label="Cubiertas por decreto" value={cubiertas} icon={<ShieldCheck />} />
      <Stat label="Sin cubrir" value={totalAusencias - cubiertas} icon={<ShieldAlert />} />
    </div>

    <div className="rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm p-4 sm:p-5 shadow-sm">
      <h3 className="mb-3 font-black text-base flex items-center gap-2 text-[#0b5c46]"><Search className="size-4" /> Filtrar y buscar ausencias</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">Filtrar por Curso
          <select value={cursoFiltro} onChange={(e) => setCursoFiltro(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">
            <option value="Todos">Todos los cursos</option>
            {courses.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">Buscar por Docente
          <input value={docenteFiltro} onChange={(e) => setDocenteFiltro(e.target.value)} placeholder="Ej. BOGARIN, ASPREA..." className="rounded-lg border border-slate-200 px-3 py-2 text-sm uppercase" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">Periodo de fechas
          <select value={modoFecha} onChange={(e) => setModoFecha(e.target.value as 'todo' | 'rango')} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">
            <option value="todo">Todo el historial</option><option value="rango">Desde / Hasta específico</option>
          </select>
        </label>
        {modoFecha === 'rango' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-600">Desde <input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-2 text-xs" /></label>
            <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-600">Hasta <input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-2 text-xs" /></label>
          </div>
        )}
      </div>
    </div>

    <div className="rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm p-4 sm:p-5 shadow-sm">
      <h3 className="mb-4 font-black text-lg text-[#0b5c46]">Registrar nueva ausencia docente</h3>
      <form onSubmit={registrarAusencia} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">Curso
          <select value={cursoInput} onChange={(e) => setCursoInput(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#0b5c46]">
            {courses.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">Fecha
          <input type="date" value={fechaInput} onChange={(e) => setFechaInput(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#0b5c46]" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600 sm:col-span-2 lg:col-span-4">Clase programada ({nombreDiaSemana})
          <select value={claseSeleccionada} onChange={(e) => setClaseSeleccionada(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-[#0b5c46] outline-none focus:ring-2 focus:ring-[#0b5c46] bg-slate-50">
            <option value="manual">-- Ingreso manual libre --</option>
            {opcionesDelDia.map((b) => <option key={b.id} value={b.id}>{b.horario} hs | {b.materia} ({b.suplente || b.docente})</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600 sm:col-span-1 lg:col-span-2">Docente ausente
          <input value={docenteInput} onChange={(e) => setDocenteInput(e.target.value)} placeholder="Ej. BOGARIN" className="rounded-lg border border-slate-200 px-3 py-2 text-sm uppercase" required />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600 sm:col-span-1 lg:col-span-2">Materia
          <input value={materiaInput} onChange={(e) => setMateriaInput(e.target.value)} placeholder="Ej. Matemática" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600 sm:col-span-1 lg:col-span-2">Estado de Cobertura
          <select value={estadoCob} onChange={(e) => setEstadoCob(e.target.value as CoberturaStatus)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#0b5c46]">
            <option value="Sin cubrir">Sin cubrir</option><option value="Cubierto por Decreto">Cubierto por Decreto</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600 sm:col-span-1 lg:col-span-4">Profesor que cubre / Obs.
          <input value={docenteDecreto} onChange={(e) => setDocenteDecreto(e.target.value)} placeholder="Ej. ASPREA" disabled={estadoCob === 'Sin cubrir'} className="rounded-lg border border-slate-200 px-3 py-2 text-sm uppercase disabled:bg-slate-100" />
        </label>
        <div className="sm:col-span-2 lg:col-span-2 flex items-end justify-end">
          <Button type="submit" className="bg-[#0b5c46] text-white hover:bg-[#074030] w-full shadow-md h-[38px]">Registrar ausencia</Button>
        </div>
      </form>
    </div>

    <div className="overflow-hidden rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm shadow-sm flex flex-col">
      <div className="border-b border-white/20 p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h3 className="font-black text-lg text-[#0b5c46]">Historial de ausencias y cobertura</h3>
          <p className="text-xs text-slate-500">Mostrando {ausenciasFiltradas.length} registros según los filtros seleccionados</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={descargarExcelAusencias} className="border-blue-600 text-blue-700 hover:bg-blue-50 bg-white font-bold">
            <FileSpreadsheet className="size-4 mr-1.5" />
            Exportar Excel
          </Button>
          {viewMode === 'lista' && (
            <Button variant="outline" size="sm" onClick={() => setSortOrder((o) => o === 'desc' ? 'asc' : 'desc')} className="bg-white font-bold text-slate-700">
              <ArrowDownUp className="size-4 mr-2" />
              {sortOrder === 'desc' ? 'Orden: Más recientes' : 'Orden: Más antiguas'}
            </Button>
          )}
          <div className="bg-slate-100 p-1 rounded-lg flex border border-slate-200">
            <button onClick={() => setViewMode('lista')} className={`px-3 py-1.5 text-xs font-bold rounded-md flex items-center gap-1.5 ${viewMode === 'lista' ? 'bg-white shadow-sm text-[#0b5c46]' : 'text-slate-500 hover:text-slate-700'}`}>
              <ListFilter className="size-3.5" /> Lista
            </button>
            <button onClick={() => setViewMode('calendario')} className={`px-3 py-1.5 text-xs font-bold rounded-md flex items-center gap-1.5 ${viewMode === 'calendario' ? 'bg-white shadow-sm text-[#0b5c46]' : 'text-slate-500 hover:text-slate-700'}`}>
              <CalendarDays className="size-3.5" /> Calendario
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'lista' ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#0b5c46] text-xs uppercase tracking-wider text-white">
              <tr><th className="p-3">Curso</th><th>Fecha</th><th>Docente ausente</th><th>Materia</th><th>Estado</th><th>Cubre por decreto / Observación</th><th /></tr>
            </thead>
            <tbody>
              {ausenciasParaTabla.length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-slate-400 font-semibold">No se encontraron ausencias con los filtros seleccionados.</td></tr>
              ) : (
                ausenciasParaTabla.map((a, idx) => (
                  <tr key={`${a.id}-${idx}`} className="border-t border-slate-100 hover:bg-[#f4faed]">
                    <td className="p-3 font-bold">{a.curso}</td><td>{a.fecha}</td><td className="font-black text-slate-800">{a.docenteAusente}</td><td className="font-bold text-[#1b5014]">{a.materia}</td>
                    <td><span className={`rounded-full px-2.5 py-1 text-xs font-bold shadow-sm border ${a.estadoCobertura === 'Cubierto por Decreto' ? 'bg-green-100 text-green-800 border-green-200' : 'bg-red-50 text-red-700 border-red-100'}`}>{a.estadoCobertura}</span></td>
                    <td className="font-bold text-slate-700">{a.docenteDecreto}</td>
                    <td><Button variant="ghost" size="sm" onClick={() => borrarAusencia(a)} aria-label="Borrar ausencia" className="text-red-600 hover:text-red-700 h-8 px-2"><Trash2 className="size-4" /></Button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-4 sm:p-6 bg-slate-50/50">
          <div className="flex items-center justify-between mb-6">
            <Button variant="outline" onClick={() => setCalendarDate(new Date(calYear, calMonth - 1, 1))} className="bg-white px-3 font-black text-lg">{'<'}</Button>
            <div className="text-center">
              <h2 className="text-xl sm:text-2xl font-black uppercase text-slate-900 tracking-tight">{monthNames[calMonth]}</h2>
              <p className="text-lg font-bold text-red-600 leading-none">{calYear}</p>
            </div>
            <Button variant="outline" onClick={() => setCalendarDate(new Date(calYear, calMonth + 1, 1))} className="bg-white px-3 font-black text-lg">{'>'}</Button>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[700px] grid grid-cols-7 border border-[#2c3e50] rounded-xl overflow-hidden bg-white shadow-sm">
              {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((d) => (
                <div key={d} className="bg-[#2c3e50] text-white text-center py-2.5 text-xs font-bold tracking-wider">{d}</div>
              ))}

              {Array.from({ length: firstDay }).map((_, i) => <div key={`blank-${i}`} className="border-b border-r border-slate-200 bg-slate-50 min-h-[120px]" />)}

              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1
                const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                const dayAbsences = porFecha.get(dateStr) ?? []
                return (
                  <div key={day} className="border-b border-r border-slate-200 p-2 min-h-[120px] flex flex-col hover:bg-slate-50 transition">
                    <span className={`text-sm font-black mb-1 ${dateStr === hoy ? 'text-blue-600' : 'text-slate-800'}`}>{day}</span>
                    <div className="flex flex-col gap-1.5 overflow-y-auto flex-1 h-0 scrollbar-none">
                      {dayAbsences.map((a, idx) => (
                        <div key={`${a.id}-${idx}`} className="text-[9px] leading-tight bg-red-50 text-red-700 p-1.5 rounded-md border border-red-100 font-bold shadow-sm uppercase flex flex-col gap-0.5">
                          <span className="text-[8px] bg-red-200/50 w-fit px-1 rounded-sm text-red-800">{a.curso}</span>
                          <span className="line-clamp-2">{a.docenteAusente}</span>
                          <span className="text-[7.5px] text-red-600/90 font-semibold line-clamp-1 leading-none">{a.materia}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
}
