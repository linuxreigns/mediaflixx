import React from "react"
import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { ProfileProvider } from '@/lib/profile-context'
import './globals.css'

export const metadata: Metadata = {
  title: 'MediaFlix - Home Media Center',
  description: 'Your personal streaming experience for movies and TV shows',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  themeColor: '#0f0f14',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-background text-foreground">
        <ProfileProvider>
          {children}
        </ProfileProvider>
        <Analytics />
      </body>
    </html>
  )
}
