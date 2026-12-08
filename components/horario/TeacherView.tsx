'use client'

import { useMemo, useState } from 'react'
import { ArrowDownUp, CalendarDays, Check, ChevronDown, Pencil, Search, ShieldCheck, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Stat } from './comunes'
import { type AusenciaRecord, type Block, statusStyle } from '@/lib/horario'

type Props = {
  query: string
  setQuery: (q: string) => void
  teachers: string[]
  blocks: Block[]
  setEditing: (b: Block) => void
  ausencias: AusenciaRecord[]
}

export default function TeacherView({ query, setQuery, teachers, blocks, setEditing, ausencias }: Props) {
  const [status, setStatus] = useState('Todos')
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')

  const isExact = teachers.includes(query)

  const filtered = useMemo(() => isExact
    ? blocks.filter((b) => {
        if (b.docente !== query && b.suplente !== query) return false
        if (status === 'Todos') return true
        if (status === 'Suplentes') return b.suplente === query
        return b.situacionRevista === status && b.docente === query
      })
    : [], [isExact, blocks, query, status])

  const selected = isExact ? query : (query ? 'Seleccioná un docente de la lista lateral' : 'Todos los docentes')

  const ausenciasDelDocente = useMemo(() => isExact
    ? ausencias
        .filter((a) => a.docenteAusente === query || a.docenteDecreto === query)
        .sort((a, b) => sortOrder === 'desc' ? (b.fecha || '').localeCompare(a.fecha || '') : (a.fecha || '').localeCompare(b.fecha || ''))
    : [], [isExact, ausencias, query, sortOrder])

  const q = query.toLowerCase()
  const listaDocentes = useMemo(() => teachers.filter((t) => t.toLowerCase().includes(q)), [teachers, q])

  return <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
    <aside className="rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm p-4 shadow-sm h-fit">
      <p className="mb-2 text-sm font-black text-[#0b5c46]">Buscar docente</p>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre o apellido..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#0b5c46]" />
      </div>
      <div className="mt-3 flex flex-col gap-1 max-h-[300px] sm:max-h-[400px] overflow-y-auto pr-1">
        {listaDocentes.map((t) => (
          <button key={t} onClick={() => setQuery(t)} className="flex items-center justify-between rounded-lg px-2 py-2 text-left text-sm font-semibold hover:bg-[#f4faed]">{t}<ChevronDown className="size-3 -rotate-90 text-slate-400" /></button>
        ))}
      </div>
    </aside>
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Bloques semanales" value={filtered.length} icon={<CalendarDays />} />
        <Stat label="Cursos asignados" value={new Set(filtered.map((b) => b.curso)).size} icon={<Users />} />
        <Stat label="Como titular" value={filtered.filter((b) => b.situacionRevista === 'Titular' && b.docente === query).length} icon={<ShieldCheck />} />
        <Stat label="Como suplente" value={filtered.filter((b) => b.suplente && b.suplente === query).length} icon={<Check />} />
      </div>

      <div className="rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <h3 className="font-black text-lg text-[#0b5c46]">{selected}</h3>
            <p className="text-xs text-slate-500">
              {isExact ? `${filtered.length} bloques encontrados en el horario semanal` : 'Buscá y hacé clic en un nombre de la lista lateral'}
            </p>
          </div>
          {isExact && (
            <div className="flex flex-wrap gap-1">
              {['Todos', 'Titular', 'Provisional', 'Titular Interino', 'Suplentes'].map((x) => (
                <button key={x} onClick={() => setStatus(x)} className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${status === x ? 'bg-[#0b5c46] text-white shadow-md' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>{x}</button>
              ))}
            </div>
          )}
        </div>

        {isExact && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-[#0b5c46] text-xs uppercase tracking-wider text-white">
                <tr><th className="p-3">Curso</th><th>Materia</th><th>Día / horario</th><th>Tipo</th><th>Situación</th><th /></tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id} onDoubleClick={() => setEditing(b)} className="border-t border-slate-100 hover:bg-[#f4faed] cursor-pointer transition">
                    <td className="p-3 font-bold">{b.curso} {b.grupo && <span className="text-xs font-normal text-slate-500">({b.grupo})</span>}</td>
                    <td className="font-bold text-[#1b5014]">{b.materia}<div className="text-xs text-slate-600 font-semibold">{b.docente}</div></td>
                    <td>{b.dia}<div className="font-mono text-xs text-slate-500">{b.horario}</div></td>
                    <td><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold">{b.tipo}</span></td>
                    <td>
                      <span className={`text-xs font-bold ${b.suplente === query ? 'text-green-700' : (statusStyle[b.situacionRevista] || 'text-slate-600')}`}>
                        {b.suplente === query ? 'Suplente' : b.situacionRevista}
                      </span>
                    </td>
                    <td><Pencil className="size-4 text-slate-400" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isExact && ausenciasDelDocente.length > 0 && (
        <div className="rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm shadow-sm overflow-hidden mt-2">
          <div className="border-b border-white/20 p-4 bg-slate-50/80 flex flex-wrap gap-4 justify-between items-center">
            <div>
              <h3 className="font-black text-base text-[#0b5c46]">Ausencias y Coberturas Registradas</h3>
              <p className="text-xs text-slate-500">Historial de faltas o suplencias por decreto de este docente.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setSortOrder((o) => o === 'desc' ? 'asc' : 'desc')} className="bg-white">
              <ArrowDownUp className="size-4 mr-2" />
              {sortOrder === 'desc' ? 'Más recientes primero' : 'Más antiguas primero'}
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-100/80 text-xs uppercase tracking-wider text-slate-700">
                <tr><th className="p-3">Fecha</th><th>Curso</th><th>Materia</th><th>Rol en el registro</th><th>Estado de cobertura</th></tr>
              </thead>
              <tbody>
                {ausenciasDelDocente.map((a) => {
                  const isAusente = a.docenteAusente === query
                  return (
                    <tr key={a.id} className={`border-t transition ${isAusente ? 'border-red-100/50 bg-red-50/30 hover:bg-red-50' : 'border-green-100/50 bg-green-50/40 hover:bg-green-100'}`}>
                      <td className="p-3 font-bold">{a.fecha}</td>
                      <td className={`font-bold ${isAusente ? 'text-[#0b5c46]' : 'text-green-800'}`}>{a.curso}</td>
                      <td>{a.materia}</td>
                      <td>
                        {isAusente ? (
                          <span className="text-red-600 font-bold bg-white px-2 py-1 rounded-full text-xs border border-red-200 shadow-sm">Falta</span>
                        ) : (
                          <span className="text-green-700 font-bold bg-white px-2 py-1 rounded-full text-xs border border-green-300 shadow-sm">Cubre por Decreto</span>
                        )}
                      </td>
                      <td>
                        {isAusente ? (
                          <span className={`text-xs font-bold ${a.estadoCobertura === 'Cubierto por Decreto' ? 'text-green-700' : 'text-red-700'}`}>{a.estadoCobertura}</span>
                        ) : (
                          <span className="text-xs font-bold text-slate-500">Reemplaza a {a.docenteAusente}</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  </div>
}
