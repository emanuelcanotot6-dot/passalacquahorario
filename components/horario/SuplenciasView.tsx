'use client'

import { useState } from 'react'
import { Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { SetDirty, Setter, SuplenciaRecord } from '@/lib/horario'

type Props = {
  historial: SuplenciaRecord[]
  setHistorial: Setter<SuplenciaRecord[]>
  setDirty: SetDirty
}

export default function SuplenciasView({ historial, setHistorial, setDirty }: Props) {
  const [query, setQuery] = useState('')
  const q = query.toLowerCase()

  const filtrados = historial.filter((h) =>
    !q ||
    (h.suplente || '').toLowerCase().includes(q) ||
    (h.titular || '').toLowerCase().includes(q) ||
    (h.curso || '').toLowerCase().includes(q) ||
    (h.materia || '').toLowerCase().includes(q))

  function borrar(h: SuplenciaRecord) {
    setHistorial((prev) => prev.filter((x) => x !== h))
    setDirty((n) => n + 1)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm p-4 sm:p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="font-black text-lg text-[#0b5c46]">Registro de Altas y Bajas de Suplentes</h3>
            <p className="text-sm text-slate-500 mt-1">Este registro automático guarda un historial de cuándo se agregan o quitan suplentes del horario semanal.</p>
          </div>
          <div className="relative w-full sm:w-72 shrink-0">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar docente o curso..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#0b5c46]" />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-[#0b5c46] text-xs uppercase tracking-wider text-white">
              <tr><th className="p-3">Fecha</th><th>Acción</th><th>Suplente</th><th>Titular reemplazado</th><th>Curso</th><th>Materia</th><th /></tr>
            </thead>
            <tbody>
              {filtrados.length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-slate-400 font-semibold">No se encontraron registros con esa búsqueda.</td></tr>
              ) : (
                filtrados.map((h, idx) => (
                  <tr key={`${h.id}-${idx}`} className="border-t border-slate-100 hover:bg-[#f4faed] transition">
                    <td className="p-3 font-bold">{h.fecha}</td>
                    <td>
                      <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase shadow-sm border ${h.accion === 'Alta' ? 'bg-green-100 text-green-800 border-green-200' : 'bg-red-50 text-red-700 border-red-100'}`}>
                        {h.accion}
                      </span>
                    </td>
                    <td className="font-black text-slate-800 uppercase">{h.suplente}</td>
                    <td className="font-semibold text-slate-600 uppercase">{h.titular}</td>
                    <td className="font-bold text-[#0b5c46]">{h.curso}</td>
                    <td className="uppercase text-xs font-bold text-slate-700">{h.materia}</td>
                    <td>
                      <Button variant="ghost" size="sm" onClick={() => borrar(h)} aria-label="Borrar registro" className="text-red-600 hover:text-red-700 h-8 px-2"><Trash2 className="size-4" /></Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
