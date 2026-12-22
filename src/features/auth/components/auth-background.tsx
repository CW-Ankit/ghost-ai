'use client'

import React, { useEffect, useRef } from 'react'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
}

const MAX_PARTICLES = 140

export function AuthBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let particles: Particle[] = []
    let animationFrameId = 0
    let running = false
    const mouse = { x: -1000, y: -1000 }
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = reducedQuery.matches

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      initParticles()
      if (!running) draw()
    }

    const initParticles = () => {
      particles = []
      const particleCount = Math.min(
        MAX_PARTICLES,
        Math.floor((canvas.width * canvas.height) / 15000)
      )
      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.5,
          vy: (Math.random() - 0.5) * 0.5,
          size: Math.random() * 2 + 1,
        })
      }
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      particles.forEach((p) => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(91, 168, 220, 0.32)'
        ctx.fill()
      })

      ctx.lineWidth = 0.5
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const p1 = particles[i]
          const p2 = particles[j]
          const dx = p1.x - p2.x
          const dy = p1.y - p2.y
          const dist = Math.sqrt(dx * dx + dy * dy)

          if (dist < 150) {
            ctx.beginPath()
            ctx.moveTo(p1.x, p1.y)
            ctx.lineTo(p2.x, p2.y)
            ctx.strokeStyle = `rgba(91, 168, 220, ${0.18 * (1 - dist / 150)})`
            ctx.stroke()
          }
        }
      }
    }

    const animate = () => {
      // Update particles
      particles.forEach((p) => {
        p.x += p.vx
        p.y += p.vy

        if (p.x < 0 || p.x > canvas.width) p.vx *= -1
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1

        // Mouse interaction
        const dx = mouse.x - p.x
        const dy = mouse.y - p.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < 150) {
          const angle = Math.atan2(dy, dx)
          const force = (150 - dist) / 150
          p.x -= Math.cos(angle) * force * 0.5
          p.y -= Math.sin(angle) * force * 0.5
        }
      })

      draw()

      animationFrameId = requestAnimationFrame(animate)
    }

    const startAnimation = () => {
      if (running || reduced || document.hidden) return
      running = true
      animationFrameId = requestAnimationFrame(animate)
    }

    const stopAnimation = () => {
      running = false
      cancelAnimationFrame(animationFrameId)
    }

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopAnimation()
      } else {
        startAnimation()
      }
    }

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches
      if (reduced) {
        stopAnimation()
        draw()
      } else {
        startAnimation()
      }
    }

    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    reducedQuery.addEventListener('change', handleReducedMotionChange)
    resize()
    startAnimation()

    return () => {
      stopAnimation()
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      reducedQuery.removeEventListener('change', handleReducedMotionChange)
    }
  }, [])

  return <canvas ref={canvasRef} className="fixed inset-0 -z-10 bg-bg-base" />
}
