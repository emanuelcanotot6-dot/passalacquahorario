import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Gestión de Horarios · E.E.S.T. N° 6',
  description: 'Sistema de gestión de horarios y relevamiento de paro de la E.E.S.T. N° 6 de Banfield.',
  icons: {
    icon: '/favicon-48.png',
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#0b5c46',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <head>
        <link rel="preload" href="/fondo.webp" as="image" type="image/webp" />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  )
}
