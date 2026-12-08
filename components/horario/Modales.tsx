'use client'

import { useEffect, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from './comunes'
import { type Block, type SetDirty, type Setter, courses, days } from '@/lib/horario'

/** Cierra el modal con la tecla Escape. */
function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
}

export function Editor({ block, onClose, onSave, onDelete, onQuitarSuplente }: { block: Block; onClose: () => void; onSave: (b: Block) => void; onDelete: () => void; onQuitarSuplente: () => void }) {
  const [draft, setDraft] = useState(block)
  const set = (key: keyof Block, value: string) => setDraft((d) => ({ ...d, [key]: value }))
  useEscape(onClose)
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
    <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b p-5">
        <div><p className="text-xs font-bold uppercase tracking-widest text-[#0b5c46]">Edición rápida</p><h2 className="text-xl font-black">{draft.materia}</h2></div>
        <button onClick={onClose} aria-label="Cerrar"><X /></button>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Curso"><select value={draft.curso} onChange={(e) => set('curso', e.target.value)}>{courses.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Materia"><input value={draft.materia} onChange={(e) => set('materia', e.target.value)} /></Field>
        <Field label="Docente"><input value={draft.docente} onChange={(e) => set('docente', e.target.value)} /></Field>
        <Field label="Día"><select value={draft.dia} onChange={(e) => set('dia', e.target.value)}>{days.map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field label="Horario"><input value={draft.horario} onChange={(e) => set('horario', e.target.value)} placeholder="Ej. 11:50–12:50 o 07:40–10:50" /></Field>
        <Field label="Tipo de horario"><select value={draft.tipo} onChange={(e) => { const tipo = e.target.value as Block['tipo']; setDraft((d) => ({ ...d, tipo, turno: tipo === 'Taller' ? 'Taller' : 'Teoría', materia: tipo === 'Recreo' ? 'Recreo' : d.materia })) }}><option>Teoría</option><option>Taller</option><option>Recreo</option></select></Field>
        <Field label="Grupo"><select value={draft.grupo ?? ''} onChange={(e) => set('grupo', e.target.value)}><option value="">Curso completo</option><option>Grupo A</option><option>Grupo B</option><option>Ambos</option></select></Field>
        <Field label="Situación de revista"><select value={draft.situacionRevista} onChange={(e) => set('situacionRevista', e.target.value)}><option>Titular</option><option>Provisional</option><option>Titular Interino</option></select></Field>
        <Field label="Suplente" wide><input value={draft.suplente ?? ''} onChange={(e) => set('suplente', e.target.value)} placeholder="Opcional" /></Field>
      </div>
      <div className="flex items-center justify-between border-t bg-slate-50 p-4 rounded-b-2xl">
        <div className="flex flex-wrap gap-1">
          <Button variant="ghost" className="text-red-600 hover:text-red-700" onClick={onDelete}>Eliminar bloque</Button>
          {block.suplente && <Button variant="ghost" className="text-amber-700 hover:text-amber-800" onClick={onQuitarSuplente} title="Da de baja al suplente en todos los bloques de esta materia">Quitar suplente</Button>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button className="bg-[#0b5c46] text-white hover:bg-[#074030] shadow-md" onClick={() => onSave(draft)}>Guardar bloque</Button>
        </div>
      </div>
    </div>
  </div>
}

export function RecreosModal({ course, blocks, setBlocks, onClose, setDirty }: { course: string; blocks: Block[]; setBlocks: Setter<Block[]>; onClose: () => void; setDirty: SetDirty }) {
  const [horario, setHorario] = useState('09:40–09:50')
  const recreos = blocks.filter((b) => b.curso === course && b.tipo === 'Recreo')
  useEscape(onClose)

  function agregarRecreo() {
    if (!horario.trim()) return
    const nuevo: Block = {
      id: `REC-${Date.now()}`, curso: course, turno: 'Teoría', tipo: 'Recreo', dia: 'Lunes',
      horario: horario.trim(), materia: 'Recreo', docente: '', situacionRevista: 'Titular',
    }
    setBlocks((prev) => [...prev, nuevo])
    setDirty((n) => n + 1)
    setHorario('')
  }

  function eliminarRecreo(id: string) {
    setBlocks((prev) => prev.filter((b) => b.id !== id))
    setDirty((n) => n + 1)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#d35400]">Recreos · {course}</p>
            <h2 className="text-xl font-black">Administrar recreos</h2>
          </div>
          <button onClick={onClose} aria-label="Cerrar"><X /></button>
        </div>
        <div className="p-5 flex flex-col gap-4">
          <div className="flex gap-2">
            <input value={horario} onChange={(e) => setHorario(e.target.value)} placeholder="Ej. 09:40–09:50" className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#0b5c46]" />
            <Button onClick={agregarRecreo} className="bg-[#0b5c46] text-white hover:bg-[#074030]">
              <Plus className="size-4 mr-1" /> Agregar
            </Button>
          </div>
          <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
            {recreos.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No hay recreos cargados para este curso.</p>
            ) : (
              recreos.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-[#fef9e7] px-3 py-2">
                  <span className="font-mono text-sm font-bold text-[#d35400]">{r.horario}</span>
                  <Button variant="ghost" size="sm" onClick={() => eliminarRecreo(r.id)} aria-label="Eliminar recreo" className="text-red-600 hover:text-red-700 h-7 px-2">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="flex justify-end border-t bg-slate-50 p-4 rounded-b-2xl">
          <Button variant="outline" onClick={onClose}>Cerrar</Button>
        </div>
      </div>
    </div>
  )
}
