'use client'

import { useState } from 'react'
import type { PreceptorAssignment, SetDirty, Setter } from '@/lib/horario'

type Props = {
  preceptores: PreceptorAssignment[]
  setPreceptores: Setter<PreceptorAssignment[]>
  setDirty: SetDirty
}

export default function PreceptoresView({ preceptores, setPreceptores, setDirty }: Props) {
  const [filtroCurso, setFiltroCurso] = useState('')

  function actualizarPreceptor(curso: string, campo: 'preceptorTitular' | 'preceptorSuplente', valor: string) {
    setPreceptores((prev) => prev.map((p) => p.curso === curso ? { ...p, [campo]: valor.toUpperCase() } : p))
    setDirty((n) => n + 1)
  }

  const f = filtroCurso.toLowerCase()
  const filtrados = preceptores.filter((p) => !f || p.curso.toLowerCase().includes(f) || p.preceptorTitular.toLowerCase().includes(f) || p.preceptorSuplente.toLowerCase().includes(f))

  return <div className="flex flex-col gap-6">
    <div className="rounded-2xl border border-white/40 bg-white/90 backdrop-blur-sm p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-black text-lg text-[#0b5c46]">Asignación de Preceptores por Curso</h3>
          <p className="text-xs text-slate-500">Configurá el preceptor titular y suplente asignado a cada división de la escuela</p>
        </div>
        <div className="w-full sm:w-auto">
          <input value={filtroCurso} onChange={(e) => setFiltroCurso(e.target.value)} placeholder="Filtrar curso o preceptor..." className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm w-full sm:w-64 focus:ring-2 focus:ring-[#0b5c46] outline-none" />
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="bg-[#0b5c46] text-xs uppercase tracking-wider text-white">
            <tr><th className="p-3">Curso / División</th><th>Preceptor Titular</th><th>Preceptor Suplente</th></tr>
          </thead>
          <tbody>
            {filtrados.map((p) => (
              <tr key={p.curso} className="border-t border-slate-100 hover:bg-[#f4faed] transition">
                <td className="p-3 font-black text-lg text-[#0b5c46]">{p.curso}</td>
                <td className="p-2">
                  <input value={p.preceptorTitular} onChange={(e) => actualizarPreceptor(p.curso, 'preceptorTitular', e.target.value)} placeholder="Nombre del preceptor titular" className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm uppercase font-bold focus:ring-2 focus:ring-[#0b5c46] outline-none" />
                </td>
                <td className="p-2">
                  <input value={p.preceptorSuplente} onChange={(e) => actualizarPreceptor(p.curso, 'preceptorSuplente', e.target.value)} placeholder="Opcional (Suplente)" className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm uppercase font-bold focus:ring-2 focus:ring-[#0b5c46] outline-none" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
}
