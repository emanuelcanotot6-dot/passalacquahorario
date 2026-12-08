'use client'

import { useMemo, useRef, useState } from 'react'
import { Clock, Coffee, FileSpreadsheet, Image as ImageIcon, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BlockCard, Legend } from './comunes'
import { type Block, type Filtro, type PreceptorAssignment, type Setter, courses, cursoArchivo, days, logo, rangoHorario, timeToMins } from '@/lib/horario'
import { descargarExcel, descargarPng, type Celda } from '@/lib/exportar'

type Props = {
  course: string
  setCourse: (c: string) => void
  filter: Filtro
  setFilter: (f: Filtro) => void
  selectedDays: string[]
  setSelectedDays: Setter<string[]>
  blocks: Block[]
  preceptores: PreceptorAssignment[]
  setEditing: (b: Block) => void
  onAdd: () => void
  onManageRecreos: () => void
}

export default function ScheduleView({ course, setCourse, filter, setFilter, selectedDays, setSelectedDays, blocks, preceptores, setEditing, onAdd, onManageRecreos }: Props) {
  const tableRef = useRef<HTMLDivElement>(null)
  const [downloadingImg, setDownloadingImg] = useState(false)

  const courseBlocks = useMemo(() => blocks.filter((b) => b.curso === course), [blocks, course])
  const recreos = useMemo(() => courseBlocks.filter((b) => b.tipo === 'Recreo'), [courseBlocks])

  const boundaries = useMemo(() => {
    const set = new Set<string>()
    courseBlocks.forEach((b) => {
      const r = rangoHorario(b.horario)
      if (r) { set.add(r[0]); set.add(r[1]) }
    })
    return Array.from(set).sort()
  }, [courseBlocks])

  const rowHeights = boundaries.slice(0, -1).map((start, i) =>
    `minmax(${Math.max((timeToMins(boundaries[i + 1]) - timeToMins(start)) * 1.1, 40)}px, auto)`)

  const cellGroups = useMemo(() => {
    const groups: Record<string, Block[]> = {}
    courseBlocks.forEach((b) => {
      if (b.tipo === 'Recreo' || !selectedDays.includes(b.dia)) return
      if (filter !== 'Todos' && b.tipo !== filter) return
      const r = rangoHorario(b.horario)
      if (!r) return
      const key = `${b.dia}_${r[0]}_${r[1]}`
      ;(groups[key] ??= []).push(b)
    })
    return groups
  }, [courseBlocks, selectedDays, filter])

  // Bloques que no se pueden ubicar en la grilla porque su horario no se entiende
  const sinUbicar = useMemo(() => courseBlocks.filter((b) => !rangoHorario(b.horario)), [courseBlocks])

  const esRecreo = (start: string, end: string) => recreos.some((r) => {
    const rango = rangoHorario(r.horario)
    return rango && rango[0] === start && rango[1] === end
  })

  const preceptorDelCurso = preceptores.find((p) => p.curso === course)

  async function descargarExcelCursoEstetico() {
    const cursoBlocks = courseBlocks.filter((b) => b.tipo !== 'Recreo')
    const filas: Celda[][] = [
      ['E.E.S.T. N° 6 - BANFIELD'],
      [`HORARIO ESCOLAR - CURSO: ${course}`],
      [`Preceptor Titular: ${preceptorDelCurso?.preceptorTitular || 'No asignado'}  |  Suplente: ${preceptorDelCurso?.preceptorSuplente || 'Sin asignar'}`],
      [''], ['HORARIO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES'],
    ]
    boundaries.slice(0, -1).forEach((start, i) => {
      const end = boundaries[i + 1]
      const timeStr = `${start}-${end}`
      if (esRecreo(start, end)) {
        filas.push([timeStr, 'RECREO', 'RECREO', 'RECREO', 'RECREO', 'RECREO'])
        return
      }
      const fila: Celda[] = [timeStr]
      days.forEach((day) => {
        const enCelda = cursoBlocks.filter((b) => {
          const r = rangoHorario(b.horario)
          return r && b.dia === day && timeToMins(r[0]) <= timeToMins(start) && timeToMins(r[1]) >= timeToMins(end)
        })
        fila.push(enCelda.map((b) => `${b.materia} (${b.docente}${b.suplente ? ' / Sup: ' + b.suplente : ''})${b.grupo ? ' [' + b.grupo + ']' : ''}`).join(' | '))
      })
      filas.push(fila)
    })
    await descargarExcel(`horario-curso-${cursoArchivo(course)}.xlsx`, [{
      nombre: `Curso_${course.replace('°', '_').replace('°', '')}`,
      filas,
      anchos: [15, 28, 28, 28, 28, 28],
    }])
  }

  async function descargarImagenCurso() {
    if (!tableRef.current) return
    setDownloadingImg(true)
    try { await descargarPng(tableRef.current, `horario-curso-${cursoArchivo(course)}.png`, '#ffffff') }
    catch { alert('No se pudo generar la imagen.') }
    finally { setDownloadingImg(false) }
  }

  return <>
    <div className="mb-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 rounded-2xl border border-[#d7e8c9] bg-white/90 backdrop-blur-sm p-3 shadow-sm print:hidden">
      <label className="flex items-center justify-between sm:justify-start gap-2 text-sm font-bold">Curso
        <select value={course} onChange={(e) => setCourse(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-black outline-none focus:ring-2 focus:ring-[#0b5c46]">
          {courses.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 justify-center">
        {days.map((day) => <button key={day} onClick={() => setSelectedDays((current) => current.includes(day) ? current.filter((item) => item !== day) : days.filter((d) => d === day || current.includes(d)))} className={`rounded-md px-2 py-1.5 text-xs font-bold ${selectedDays.includes(day) ? 'bg-white text-[#0b5c46] shadow-sm' : 'text-slate-400'}`}>{day.slice(0, 3)}</button>)}
      </div>
      <div className="flex rounded-lg bg-slate-100 p-1 justify-center">
        {(['Todos', 'Teoría', 'Taller'] as const).map((x) => <button key={x} onClick={() => setFilter(x)} className={`rounded-md px-3 py-1.5 text-xs font-bold ${filter === x ? 'bg-white text-[#168000] shadow-sm' : 'text-slate-500'}`}>{x === 'Todos' ? 'Todos' : `Solo ${x}`}</button>)}
      </div>
      <div className="flex flex-wrap gap-2 sm:ml-auto w-full sm:w-auto">
        <Button variant="outline" className="flex-1 sm:flex-none border-[#f39c12] text-[#d35400] hover:bg-[#fef9e7] bg-white/80" onClick={onManageRecreos}><Clock className="size-4 mr-1" /> Recreos</Button>
        <Button variant="outline" className="flex-1 sm:flex-none border-blue-600 text-blue-700 hover:bg-blue-50 bg-white/80" onClick={descargarExcelCursoEstetico}><FileSpreadsheet className="size-4 mr-1" /> Excel</Button>
        <Button variant="outline" className="flex-1 sm:flex-none border-purple-600 text-purple-700 hover:bg-purple-50 bg-white/80" onClick={descargarImagenCurso} disabled={downloadingImg}>
          <ImageIcon className="size-4 mr-1" /> {downloadingImg ? 'Generando...' : 'Descargar PNG'}
        </Button>
        <Button className="bg-[#0b5c46] text-white hover:bg-[#074030] flex-1 sm:flex-none shadow-md" onClick={onAdd}><span className="text-lg leading-none">+</span> Agregar</Button>
      </div>
    </div>

    <div className="mb-4 flex flex-col sm:flex-row flex-wrap gap-2 text-xs font-semibold justify-between items-start sm:items-center print:hidden bg-white/80 p-2 rounded-xl border border-white/40">
      <div className="flex flex-wrap gap-2">
        <Legend color="bg-[#0052cc]" label="Titular" />
        <Legend color="bg-[#cc0000]" label="Provisional" />
        <Legend color="bg-slate-900" label="Titular interino" />
        <Legend color="bg-[#0b5c46]" label="Suplente" />
      </div>
      <span className="text-slate-600">Doble clic en los cuadrados para editarlos</span>
    </div>

    {sinUbicar.length > 0 && (
      <div role="alert" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 print:hidden">
        <p className="font-bold">⚠️ {sinUbicar.length === 1 ? 'Hay 1 bloque que no aparece' : `Hay ${sinUbicar.length} bloques que no aparecen`} en la grilla porque el horario no se entiende. Hacé clic para corregirlo:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {sinUbicar.map((b) => <button key={b.id} onClick={() => setEditing(b)} className="rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-bold hover:bg-amber-100">{b.tipo === 'Recreo' ? 'Recreo' : b.materia} · {b.dia} · “{b.horario || 'sin horario'}”</button>)}
        </div>
      </div>
    )}

    <div className="w-full max-w-full overflow-x-auto rounded-2xl">
    <div ref={tableRef} className="relative w-full min-w-[850px] bg-white p-4 sm:p-6 rounded-2xl shadow-xl print:shadow-none print:p-0">
      <div className="relative z-10 w-full">
        <div className="flex items-center justify-between mb-6 sm:mb-8 px-2">
          <div className="flex items-center gap-4">
            <img src={logo} alt="Escudo E.E.S.T. N° 6" width={64} height={64} className="w-14 h-14 sm:w-16 sm:h-16 object-contain drop-shadow-sm" />
            <div className="flex flex-col">
              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.25em] text-[#0b5c46]">E.E.S.T. N° 6 · Banfield</span>
              <div className="flex items-baseline gap-2 sm:gap-3">
                <h2 className="text-3xl sm:text-4xl font-black tracking-tighter text-[#0b5c46]">Horario Escolar</h2>
                <span className="text-[#0b5c46] text-lg sm:text-xl font-bold tracking-widest uppercase">CURSO {course}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            {preceptorDelCurso && (
              <div className="flex items-center gap-3">
                <div className="bg-transparent p-1"><UserCheck className="size-6 text-[#0b5c46] opacity-80" /></div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase text-slate-500 tracking-widest leading-none mb-1">Preceptor Titular</span>
                  <span className="text-sm sm:text-base font-black text-slate-800 leading-none uppercase">{preceptorDelCurso.preceptorTitular || 'No asignado'}</span>
                  {preceptorDelCurso.preceptorSuplente && <span className="text-[10px] font-bold text-slate-500 mt-1 uppercase">Sup: {preceptorDelCurso.preceptorSuplente}</span>}
                </div>
              </div>
            )}
            <div className="hidden sm:block border-l border-slate-300 pl-4 py-1">
              <p className="text-[11px] font-semibold italic text-slate-600 leading-tight w-28">Formación técnica,<br />construyendo futuros</p>
            </div>
          </div>
        </div>

        <div className="pb-2">
          {boundaries.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: `70px repeat(${selectedDays.length}, minmax(130px, 1fr))`, gridTemplateRows: `36px ${rowHeights.join(' ')}` }} className="border border-slate-200 bg-white rounded-xl overflow-hidden relative shadow-sm">
              <div className="border-r border-b border-white/20 bg-[#0b5c46] p-2 flex items-center justify-center font-black text-white text-[10px] uppercase tracking-widest shadow-inner z-30"><Clock className="size-4 mr-1.5 opacity-80" /> HORARIO</div>
              {selectedDays.map((d, i) => <div key={d} style={{ gridColumn: i + 2, gridRow: 1 }} className="border-r border-b border-white/20 bg-[#0b5c46] p-2 flex items-center justify-center font-black text-white text-xs uppercase tracking-[0.2em] shadow-inner z-30">{d}</div>)}
              {selectedDays.map((_, dIdx) => boundaries.slice(0, -1).map((__, rIdx) => <div key={`cell-${dIdx}-${rIdx}`} style={{ gridColumn: dIdx + 2, gridRow: rIdx + 2 }} className="border-r border-b border-slate-100" />))}

              {recreos.map((r) => {
                const rango = rangoHorario(r.horario)
                if (!rango || boundaries.indexOf(rango[0]) === -1) return null
                return (
                  <div key={r.id} style={{ gridColumn: '2 / -1', gridRow: `${boundaries.indexOf(rango[0]) + 2} / ${boundaries.indexOf(rango[1]) + 2}` }} onDoubleClick={() => setEditing(r)} className="bg-[#fef9e7] z-0 flex items-center justify-center border-b border-t border-slate-100 cursor-pointer">
                    <div className="flex items-center gap-2 text-[#d35400] opacity-90"><Coffee className="size-4" /><span className="text-[11px] sm:text-xs font-black uppercase tracking-[0.5em]">RECREO</span></div>
                  </div>
                )
              })}

              {boundaries.slice(0, -1).map((start, rIdx) => {
                const end = boundaries[rIdx + 1]
                const recreo = esRecreo(start, end)
                return (
                  <div key={`time-${rIdx}`} style={{ gridColumn: 1, gridRow: rIdx + 2 }} className={`border-r border-b border-slate-200 flex flex-col items-center justify-center p-1 font-mono z-20 ${recreo ? 'bg-[#fef9e7]' : 'bg-[#f8fafc]'}`}>
                    {recreo ? (
                      <><span className="text-[#d35400] text-[11px] sm:text-[13px] font-black leading-none">{start}</span><span className="text-[#e67e22] font-bold text-[8px] sm:text-[9px] leading-none mt-1">{end}</span></>
                    ) : (
                      <><span className="text-slate-800 text-[11px] sm:text-[13px] font-black leading-none">{start}</span><span className="text-slate-400 font-bold text-[8px] sm:text-[9px] mt-1 leading-none">{end}</span></>
                    )}
                  </div>
                )
              })}

              {Object.entries(cellGroups).map(([key, blocksInCell]) => {
                const [dia, start, end] = key.split('_')
                const colIdx = selectedDays.indexOf(dia) + 2
                if (boundaries.indexOf(start) === -1 || colIdx < 2) return null
                return (
                  <div key={key} style={{ gridColumn: colIdx, gridRow: `${boundaries.indexOf(start) + 2} / ${boundaries.indexOf(end) + 2}` }} className="p-0.5 sm:p-1 z-10 relative">
                    <div className={`flex gap-1 h-full w-full ${blocksInCell.length > 1 ? 'flex-row' : 'flex-col'}`}>
                      {blocksInCell.map((b) => <div key={b.id} className="flex-1 min-w-0 h-full w-full"><BlockCard block={b} onDoubleClick={() => setEditing(b)} /></div>)}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="p-10 text-center text-slate-500 font-semibold border-2 border-dashed border-slate-300 rounded-xl bg-slate-50">No hay horarios cargados para este curso.</div>
          )}
        </div>
      </div>
    </div>
    </div>
  </>
}
