'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { ArrowDownUp, CalendarDays, Check, Cloud, Download, FileSpreadsheet, ShieldCheck, UserCheck, UserX, Users, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tab, VistaCargando } from '@/components/horario/comunes'
import ScheduleView from '@/components/horario/ScheduleView'
import {
  type AusenciaRecord, type Block, type Filtro, type ParoRecord, type PreceptorAssignment, type SuplenciaRecord, type View,
  courses, days, esNombreDocente, hoyLocal, limpiarNombre, logo, mismoCargo,
} from '@/lib/horario'
import { guardarPlanilla, leerPlanilla, type Lectura } from '@/lib/planilla'

// Cada pestaña se descarga recién cuando se abre por primera vez.
const TeacherView = dynamic(() => import('@/components/horario/TeacherView'), { loading: () => <VistaCargando /> })
const AusenciasView = dynamic(() => import('@/components/horario/AusenciasView'), { loading: () => <VistaCargando /> })
const PreceptoresView = dynamic(() => import('@/components/horario/PreceptoresView'), { loading: () => <VistaCargando /> })
const StrikeView = dynamic(() => import('@/components/horario/StrikeView'), { loading: () => <VistaCargando /> })
const SuplenciasView = dynamic(() => import('@/components/horario/SuplenciasView'), { loading: () => <VistaCargando /> })
const Editor = dynamic(() => import('@/components/horario/Modales').then((m) => m.Editor))
const RecreosModal = dynamic(() => import('@/components/horario/Modales').then((m) => m.RecreosModal))

const seedPreceptores: PreceptorAssignment[] = courses.map((c) => ({ curso: c, preceptorTitular: '', preceptorSuplente: '' }))
const CLAVE_STORAGE = 'eest6-clave-edicion'

function leerClave(): string | null {
  try { return localStorage.getItem(CLAVE_STORAGE) } catch { return null }
}
function guardarClave(clave: string | null) {
  try { if (clave) localStorage.setItem(CLAVE_STORAGE, clave); else localStorage.removeItem(CLAVE_STORAGE) } catch { /* sin almacenamiento */ }
}

const titulos: Record<View, string> = {
  horario: 'Horario semanal y recreos',
  docentes: 'Buscar docentes',
  ausencias: 'Base de datos de ausencias y cobertura',
  preceptores: 'Asignación de preceptores por curso',
  suplencias: 'Registro de Altas y Bajas',
  paro: 'Historial y control diario de paro',
}

export default function Page() {
  const [view, setView] = useState<View>('horario')
  const [blocks, setBlocks] = useState<Block[]>([])
  const [ausencias, setAusencias] = useState<AusenciaRecord[]>([])
  const [historialSuplencias, setHistorialSuplencias] = useState<SuplenciaRecord[]>([])
  const [preceptores, setPreceptores] = useState<PreceptorAssignment[]>(seedPreceptores)
  const [paroHistorial, setParoHistorial] = useState<ParoRecord[]>([])

  const [course, setCourse] = useState('1°1°')
  const [filter, setFilter] = useState<Filtro>('Todos')
  const [selectedDays, setSelectedDays] = useState(days)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Block | null>(null)
  const [showRecreosModal, setShowRecreosModal] = useState(false)
  const [dirty, setDirty] = useState(0)
  const [saved, setSaved] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('Conectando con Google Drive…')

  /** Huella de la planilla en la última lectura: sirve para detectar si otra persona guardó después. */
  const huellaRef = useRef<string | null>(null)

  const aplicarLectura = useCallback((l: Lectura) => {
    const d = l.datos
    if (d.blocks) setBlocks(d.blocks)
    if (d.ausencias) setAusencias(d.ausencias)
    if (d.preceptores) setPreceptores(d.preceptores)
    if (d.paroHistorial) setParoHistorial(d.paroHistorial)
    if (d.historialSuplencias) setHistorialSuplencias(d.historialSuplencias)
    huellaRef.current = l.huella
  }, [])

  const syncSpreadsheet = useCallback(async () => {
    if (dirty > 0 && !confirm(`Tenés ${dirty} cambio(s) sin guardar. Si sincronizás ahora se van a perder. ¿Continuar?`)) return
    setSyncing(true)
    try {
      const l = await leerPlanilla()
      aplicarLectura(l)
      setDirty(0)
      setSyncMessage(`Conectado exitosamente (${l.cantidadFilas ?? courses.length} bloques sincronizados)`)
    } catch {
      setSyncMessage('No se pudo conectar · usando respaldo local')
    } finally {
      setSyncing(false)
    }
  }, [aplicarLectura, dirty])

  // Primera carga
  useEffect(() => { syncSpreadsheet() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Avisar antes de cerrar la pestaña si hay cambios sin guardar
  useEffect(() => {
    if (dirty === 0) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const teachers = useMemo(() => {
    const all = [
      ...blocks.flatMap((b) => [b.docente, b.suplente]),
      ...ausencias.flatMap((a) => [a.docenteAusente, a.docenteDecreto]),
    ].filter(esNombreDocente).map((t) => limpiarNombre(t))
    return [...new Set(all)].sort((a, b) => a.localeCompare(b))
  }, [blocks, ausencias])

  const dayBlocks = useMemo(() => blocks.filter((b) => b.tipo !== 'Recreo'), [blocks])

  function updateBlock(edited: Block) {
    const next: Block = { ...edited, docente: limpiarNombre(edited.docente), suplente: limpiarNombre(edited.suplente).toUpperCase() }
    const old = blocks.find((b) => b.id === next.id)
    const today = hoyLocal()
    const ahora = Date.now()
    const newSup = next.suplente || ''
    const oldSup = (old?.suplente || '').trim().toUpperCase()
    const cambioSuplente = oldSup !== newSup
    const registros: SuplenciaRecord[] = []
    if (cambioSuplente) {
      if (old && oldSup) registros.push({ id: `HS-${ahora}-B`, fecha: today, curso: next.curso, materia: next.materia, titular: next.docente, suplente: oldSup, accion: 'Baja' })
      if (newSup) registros.push({ id: `HS-${ahora}-A`, fecha: today, curso: next.curso, materia: next.materia, titular: next.docente, suplente: newSup, accion: 'Alta' })
    }
    if (registros.length) setHistorialSuplencias((prev) => [...registros, ...prev])

    setBlocks((current) => {
      if (!old) return [...current, next]
      // Si cambió el suplente, se aplica a los bloques hermanos (mismo curso, materia, docente y grupo que tenía el bloque)
      return current.map((b) => b.id === next.id ? next : (cambioSuplente && mismoCargo(b, old)) ? { ...b, suplente: next.suplente } : b)
    })
    setEditing(null)
    setDirty((n) => n + 1)
  }

  function quitarSuplente() {
    if (!editing?.suplente) return
    const e = editing
    setHistorialSuplencias((prev) => [{ id: `HS-${Date.now()}-B`, fecha: hoyLocal(), curso: e.curso, materia: e.materia, titular: e.docente, suplente: e.suplente!.trim().toUpperCase(), accion: 'Baja' }, ...prev])
    setBlocks((bs) => bs.map((b) => mismoCargo(b, e) ? { ...b, suplente: '' } : b))
    setEditing(null)
    setDirty((n) => n + 1)
  }

  function deleteBlock() {
    if (!editing) return
    if (!confirm(`¿Eliminar el bloque "${editing.materia}" del ${editing.dia} ${editing.horario}?`)) return
    const id = editing.id
    setBlocks((bs) => bs.filter((b) => b.id !== id))
    setEditing(null)
    setDirty((n) => n + 1)
  }

  async function descargarBaseCompletaExcel() {
    const { descargarExcel, objetosAFilas } = await import('@/lib/exportar')
    const dataRows = blocks.map((b) => ({
      Curso: b.curso, Turno: b.turno, Tipo: b.tipo, Día: b.dia, Grupo: b.grupo || '',
      Horario: b.horario, Materia: b.materia, Docente: b.docente, 'Situación Revista': b.situacionRevista, Suplente: b.suplente || '',
    }))
    await descargarExcel('HORARIOS-app-actualizado.xlsx', [
      { nombre: 'DATA_CON_SITUACION', filas: objetosAFilas(dataRows) },
      { nombre: 'PRECEPTORES', filas: objetosAFilas(preceptores) },
      { nombre: 'RELEVAMIENTO_PARO', filas: objetosAFilas(paroHistorial) },
      { nombre: 'AUSENCIAS_HISTORICO', filas: objetosAFilas(ausencias) },
      { nombre: 'HISTORIAL_SUPLENCIAS', filas: objetosAFilas(historialSuplencias) },
    ])
  }

  async function save() {
    if (blocks.length === 0) { alert('Sincronizando datos... Esperá un segundo antes de guardar.'); return }
    setSyncing(true)
    setSyncMessage('Comprobando si hubo cambios de otra persona…')
    try {
      // 1) ¿Alguien guardó en la planilla desde que la leímos?
      try {
        const actual = await leerPlanilla()
        if (actual.huella !== huellaRef.current &&
          !confirm('Otra persona modificó la planilla desde tu última sincronización.\n\nSi guardás ahora vas a reemplazar sus cambios con los tuyos.\n\n¿Guardar igual? (Cancelar para no guardar)')) {
          setSyncMessage('Guardado cancelado · hay cambios nuevos en la planilla')
          return
        }
      } catch {
        if (!confirm('No se pudo comprobar si otra persona hizo cambios. ¿Guardar igual?')) { setSyncMessage('Guardado cancelado'); return }
      }

      // 2) Guardar (pidiendo la clave de edición si la planilla la exige)
      setSyncMessage('Guardando en Google Drive…')
      const envio = { rows: blocks, ausencias, preceptores, paroHistorial, historialSuplencias }
      let clave = leerClave()
      let res = await guardarPlanilla(envio, clave)
      if (!res.ok && res.motivo === 'clave') {
        guardarClave(null)
        clave = prompt(clave ? 'La clave de edición no es correcta. Ingresala de nuevo:' : 'Ingresá la clave de edición para guardar:')
        if (!clave) { setSyncMessage('Guardado cancelado · falta la clave de edición'); return }
        res = await guardarPlanilla(envio, clave)
      }

      if (res.ok) {
        if (clave) guardarClave(clave)
        huellaRef.current = res.lectura.huella
        setSaved(true); setDirty(0); setSyncMessage('Guardado y verificado en Google Drive')
        setTimeout(() => setSaved(false), 2600)
      } else if (res.motivo === 'clave') {
        setSyncMessage('No se guardó: la clave de edición no es correcta')
      } else if (res.motivo === 'no_verificado') {
        setSyncMessage('⚠️ No se pudo confirmar el guardado. Revisá la planilla antes de volver a guardar.')
      } else {
        setSyncMessage(`No se pudo guardar en Google Drive${res.detalle ? ` (${res.detalle})` : ''}`)
      }
    } finally {
      setSyncing(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 w-full h-[100dvh] -z-10 bg-[url('/fondo.webp')] bg-cover bg-center bg-no-repeat pointer-events-none opacity-90" />
      <div className="min-h-screen text-slate-950 flex flex-col">
        <header className="border-b border-white/20 bg-white/90 backdrop-blur-md shadow-sm print:hidden">
          <div className="mx-auto flex max-w-[1500px] flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-5 py-3">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <img src={logo} alt="Escudo E.E.S.T. N° 6" width={56} height={56} fetchPriority="high" className="size-12 sm:size-14 object-contain shrink-0" />
              <div>
                <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#0b5c46]">E.E.S.T. N° 6</div>
                <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900">Gestión de Horarios, Preceptores y Paros</h1>
                <p className="text-[11px] sm:text-xs text-slate-600">Banfield · Lomas de Zamora</p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button variant="outline" size="sm" onClick={descargarBaseCompletaExcel} className="bg-white/80"><FileSpreadsheet data-icon="inline-start" />Base Completa (Excel)</Button>
              <Button variant="outline" size="sm" onClick={syncSpreadsheet} disabled={syncing} className="bg-white/80"><Download data-icon="inline-start" />{syncing ? 'Conectando…' : 'Sincronizar'}</Button>
            </div>
          </div>
          <nav className="mx-auto flex max-w-[1500px] gap-1 overflow-x-auto px-4 sm:px-5 scrollbar-none">
            <Tab active={view === 'horario'} onClick={() => setView('horario')} icon={<CalendarDays className="size-4 shrink-0" />} label="Horarios" />
            <Tab active={view === 'docentes'} onClick={() => setView('docentes')} icon={<Users className="size-4 shrink-0" />} label="Docentes" />
            <Tab active={view === 'ausencias'} onClick={() => setView('ausencias')} icon={<UserX className="size-4 shrink-0" />} label="Ausencias" />
            <Tab active={view === 'preceptores'} onClick={() => setView('preceptores')} icon={<UserCheck className="size-4 shrink-0" />} label="Preceptores" />
            <Tab active={view === 'paro'} onClick={() => setView('paro')} icon={<ShieldCheck className="size-4 shrink-0" />} label="Registro de Paro" />
            <Tab active={view === 'suplencias'} onClick={() => setView('suplencias')} icon={<ArrowDownUp className="size-4 shrink-0" />} label="Altas/Bajas" />
          </nav>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 sm:px-5 py-4 sm:py-6 flex-1 w-full">
          <div className="mb-6 print:hidden">
            <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-between gap-3 bg-white/80 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-white/40">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-[0.15em] text-[#0b5c46]">Panel de control</p>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">{titulos[view]}</h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600" aria-live="polite">Actualización activa · {syncMessage}</p>
              </div>
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <Button className="bg-[#0b5c46] text-white hover:bg-[#074030] flex-1 sm:flex-none shadow-md" onClick={save} disabled={syncing || saved}>
                  {saved ? <Check data-icon="inline-start" /> : <Cloud data-icon="inline-start" />}
                  {saved ? 'Guardado' : dirty ? `Guardar (${dirty})` : 'Guardar cambios'}
                </Button>
              </div>
            </div>
          </div>

          {view === 'horario' && <ScheduleView course={course} setCourse={setCourse} filter={filter} setFilter={setFilter} selectedDays={selectedDays} setSelectedDays={setSelectedDays} blocks={blocks} preceptores={preceptores} setEditing={setEditing} onAdd={() => setEditing({ id: crypto.randomUUID(), curso: course, turno: 'Teoría', tipo: 'Teoría', dia: 'Lunes', horario: '07:40–08:40', materia: 'Nueva materia', docente: '', situacionRevista: 'Titular' })} onManageRecreos={() => setShowRecreosModal(true)} />}
          {view === 'docentes' && <TeacherView query={query} setQuery={setQuery} teachers={teachers} blocks={blocks} setEditing={setEditing} ausencias={ausencias} />}
          {view === 'ausencias' && <AusenciasView ausencias={ausencias} setAusencias={setAusencias} setDirty={setDirty} blocks={blocks} />}
          {view === 'preceptores' && <PreceptoresView preceptores={preceptores} setPreceptores={setPreceptores} setDirty={setDirty} />}
          {view === 'paro' && <StrikeView dayBlocks={dayBlocks} paroHistorial={paroHistorial} setParoHistorial={setParoHistorial} setDirty={setDirty} preceptores={preceptores} />}
          {view === 'suplencias' && <SuplenciasView historial={historialSuplencias} setHistorial={setHistorialSuplencias} setDirty={setDirty} />}
        </main>

        <footer className="mx-auto flex max-w-[1500px] flex-col sm:flex-row items-center justify-between gap-2 border-t border-white/20 px-4 sm:px-5 py-4 text-xs text-slate-600 print:hidden text-center sm:text-left bg-white/80 backdrop-blur-md mt-auto w-full">
          <span>© 2026 E.E.S.T. N° 6 · Sistema de Gestión Escolar</span>
          <span className="flex items-center gap-1.5"><Zap className="size-3 text-[#388e3c]" />Sincronización en vivo con Drive</span>
        </footer>
        {editing && <Editor block={editing} onClose={() => setEditing(null)} onSave={updateBlock} onDelete={deleteBlock} onQuitarSuplente={quitarSuplente} />}
        {showRecreosModal && <RecreosModal course={course} blocks={blocks} setBlocks={setBlocks} onClose={() => setShowRecreosModal(false)} setDirty={setDirty} />}
      </div>
    </>
  )
}
