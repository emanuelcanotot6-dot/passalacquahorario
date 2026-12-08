// Exportaciones a Excel y PNG.
// Las librerías (exceljs y html-to-image) se cargan recién cuando se aprieta el botón,
// así no pesan en la carga inicial de la página.

export type Celda = string | number
export type Hoja = {
  nombre: string
  filas: Celda[][]
  /** Ancho de cada columna en caracteres. */
  anchos?: number[]
  /** Rangos a combinar, por ejemplo 'A2:D2'. */
  combinar?: string[]
}

function descargarUrl(url: string, archivo: string) {
  const link = document.createElement('a')
  link.download = archivo
  link.href = url
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/** Excel no acepta ciertos caracteres ni más de 31 letras en el nombre de una hoja. */
function nombreHojaValido(nombre: string): string {
  return nombre.replace(/[*?:\\/[\]]/g, '_').slice(0, 31) || 'Hoja'
}

export async function descargarExcel(archivo: string, hojas: Hoja[]) {
  const mod = await import('exceljs')
  const ExcelJS = (mod as unknown as { default?: typeof mod }).default ?? mod
  const wb = new ExcelJS.Workbook()
  for (const h of hojas) {
    const ws = wb.addWorksheet(nombreHojaValido(h.nombre))
    ws.addRows(h.filas)
    h.anchos?.forEach((ancho, i) => { ws.getColumn(i + 1).width = ancho })
    h.combinar?.forEach((rango) => ws.mergeCells(rango))
  }
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  descargarUrl(url, archivo)
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Convierte una lista de objetos en filas con encabezado (como json_to_sheet de SheetJS). */
export function objetosAFilas<T extends object>(objetos: T[]): Celda[][] {
  if (objetos.length === 0) return []
  const claves: string[] = []
  for (const o of objetos) for (const k of Object.keys(o)) if (!claves.includes(k)) claves.push(k)
  return [
    claves,
    ...objetos.map((o) => claves.map((k) => {
      const v = (o as Record<string, unknown>)[k]
      return typeof v === 'number' ? v : v == null ? '' : String(v)
    })),
  ]
}

export async function descargarPng(elemento: HTMLElement, archivo: string, fondo?: string) {
  const { toPng } = await import('html-to-image')
  const dataUrl = await toPng(elemento, { cacheBust: true, pixelRatio: 2, backgroundColor: fondo })
  descargarUrl(dataUrl, archivo)
}
