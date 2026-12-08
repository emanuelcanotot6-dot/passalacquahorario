import type { ReactNode } from 'react'
import type { Block } from '@/lib/horario'

export function Tab({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: ReactNode; label: string }) {
  return <button onClick={onClick} className={`flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-bold transition whitespace-nowrap ${active ? 'border-[#0b5c46] text-[#0b5c46]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{icon}<span>{label}</span></button>
}

export function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-2 py-1 shadow-sm"><span className={`size-2 rounded-full ${color}`} />{label}</span>
}

export function Stat({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return <div className="rounded-2xl border border-[#d7e8c9] bg-white/90 backdrop-blur-sm p-4 shadow-sm"><div className="mb-3 flex items-center justify-between text-[#0b5c46]">{icon}<span className="text-2xl font-black text-slate-900">{value}</span></div><p className="text-xs font-bold text-slate-500 uppercase">{label}</p></div>
}

export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`flex flex-col gap-1.5 text-xs font-bold text-slate-600 ${wide ? 'sm:col-span-2' : ''}`}>{label}{children}</label>
}

export function VistaCargando() {
  return <div className="rounded-2xl border border-white/40 bg-white/80 p-10 text-center text-sm font-semibold text-slate-500 shadow-sm">Cargando…</div>
}

export function BlockCard({ block, onDoubleClick }: { block: Block; onDoubleClick: () => void }) {
  const statusColorClass = block.situacionRevista === 'Titular' ? 'text-[#0052cc]' : block.situacionRevista === 'Provisional' ? 'text-[#cc0000]' : 'text-slate-900'
  return <div onDoubleClick={onDoubleClick} className={`group cursor-pointer rounded-lg border p-1.5 flex flex-col h-full w-full relative shadow-sm hover:shadow-md transition border-l-[4px] sm:border-l-[6px] min-h-max overflow-y-auto overflow-x-hidden scrollbar-none ${block.tipo === 'Teoría' ? 'border-[#8ebf42]/40 border-l-[#0b5c46] bg-[#f4fbe8]' : 'border-slate-300 border-l-slate-400 bg-slate-100'}`}>
    <div className="flex-1 flex flex-col justify-between">
      <div className="flex flex-col gap-0.5 items-start w-full">
        {block.grupo && <span className="rounded bg-[#0b5c46] px-1 py-0.5 text-[7px] sm:text-[8px] font-black text-white shrink-0 uppercase mb-0.5 shadow-sm leading-none">{block.grupo}</span>}
        <p className="text-[8.5px] sm:text-[11px] font-black uppercase tracking-tight break-words whitespace-normal w-full leading-[1.1] text-[#0b5c46]">{block.materia}</p>
      </div>
      <div className="mt-1 pt-0.5">
        <div className="flex flex-col">
          {block.docente ? <span className={`${statusColorClass} text-[9px] sm:text-[11px] font-black uppercase leading-[1.1] break-words`}>{block.docente}</span> : <span className="text-[9px] text-slate-400 font-bold uppercase">Sin docente</span>}
          <span className="text-[7.5px] sm:text-[9px] font-mono font-bold text-slate-500 mt-0.5">{block.horario}</span>
        </div>
      </div>
    </div>
    {block.suplente && (
      <div className="mt-0.5 w-fit rounded bg-white px-1 py-0.5 text-[8px] sm:text-[10px] font-black text-[#1b5e20] border border-[#c8e6c9] shrink-0 break-words uppercase whitespace-normal leading-tight">
        SUP: {block.suplente}
      </div>
    )}
  </div>
}
