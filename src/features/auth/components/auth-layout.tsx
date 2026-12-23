'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'
import { AuthBackground } from './auth-background'
import { Logo } from '@/components/ui/logo'

interface AuthLayoutProps {
  children: React.ReactNode
  title: string
}

export function AuthLayout({ children, title }: AuthLayoutProps) {
  useEffect(() => {
    document.title = `${title} | Ghost AI`
  }, [title])

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-10">
      <AuthBackground />

      <div className="relative z-10 w-full max-w-[420px] flex flex-col items-center gap-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-text-primary hover:opacity-90 transition-opacity"
        >
          <Logo className="text-accent-primary-text" size={30} />
          <span className="font-heading text-xl font-bold tracking-tighter">GHOST AI</span>
        </Link>

        <div className="w-full">{children}</div>

        <p className="text-center text-[11px] text-text-faint">
          By continuing, you agree to our{' '}
          <Link href="/terms" className="text-text-muted hover:text-text-primary underline underline-offset-4">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="text-text-muted hover:text-text-primary underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  )
}
