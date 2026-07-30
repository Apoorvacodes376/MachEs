import { useEffect, useRef } from 'react'

/* Slim line-art spider SVG for link hover */
const SPIDER_SVG = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" style="transform:translate(-11px,-11px)">
  <!-- body -->
  <ellipse cx="11" cy="12" rx="3" ry="4" stroke="#e63946" stroke-width="1.2"/>
  <!-- head -->
  <circle cx="11" cy="7.5" r="2" stroke="#e63946" stroke-width="1.2"/>
  <!-- eyes -->
  <circle cx="10" cy="7.2" r="0.5" fill="#e63946"/>
  <circle cx="12" cy="7.2" r="0.5" fill="#e63946"/>
  <!-- legs left -->
  <line x1="8" y1="10" x2="3" y2="8" stroke="#e63946" stroke-width="1" stroke-linecap="round"/>
  <line x1="8" y1="12" x2="2" y2="12" stroke="#e63946" stroke-width="1" stroke-linecap="round"/>
  <line x1="8" y1="14" x2="3" y2="16" stroke="#e63946" stroke-width="1" stroke-linecap="round"/>
  <!-- legs right -->
  <line x1="14" y1="10" x2="19" y2="8" stroke="#e63946" stroke-width="1" stroke-linecap="round"/>
  <line x1="14" y1="12" x2="20" y2="12" stroke="#e63946" stroke-width="1" stroke-linecap="round"/>
  <line x1="14" y1="14" x2="19" y2="16" stroke="#e63946" stroke-width="1" stroke-linecap="round"/>
</svg>`

/* Compact arrow pointer SVG — white outline, glow */
const ARROW_SVG = `<svg width="18" height="20" viewBox="0 0 18 20" fill="none" xmlns="http://www.w3.org/2000/svg" style="transform:translate(-1px,-1px)">
  <defs>
    <filter id="ag" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="1.2" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>
  <polygon points="2,2 2,16 6,12 9,18 11.5,17 8.5,11 15,11" fill="#e63946" stroke="rgba(255,255,255,0.72)" stroke-width="0.9" stroke-linejoin="round" filter="url(#ag)"/>
</svg>`

/* I-beam text cursor SVG */
const IBEAM_SVG = `<svg width="12" height="20" viewBox="0 0 12 20" fill="none" xmlns="http://www.w3.org/2000/svg" style="transform:translate(-6px,-10px)">
  <line x1="6" y1="0" x2="6" y2="20" stroke="rgba(255,255,255,0.9)" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="2" y1="0" x2="10" y2="0" stroke="rgba(255,255,255,0.9)" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="2" y1="20" x2="10" y2="20" stroke="rgba(255,255,255,0.9)" stroke-width="1.5" stroke-linecap="round"/>
  <!-- glow -->
  <line x1="6" y1="0" x2="6" y2="20" stroke="rgba(255,255,255,0.25)" stroke-width="5" stroke-linecap="round"/>
</svg>`

/* Web-burst click effect — thin radiating lines */
function spawnWebBurst(x, y) {
  const old = document.getElementById('cursor-web-burst')
  if (old) old.remove()

  const size = 48
  const half = size / 2
  // 8 spokes at 45° intervals
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const angle = (i * 45 * Math.PI) / 180
    const x2 = half + Math.cos(angle) * (half - 2)
    const y2 = half + Math.sin(angle) * (half - 2)
    return `<line x1="${half}" y1="${half}" x2="${x2}" y2="${y2}" stroke-width="1.2" stroke-linecap="round"/>`
  }).join('')

  // Connecting arc segments between spokes (inner ring)
  const r1 = 8, r2 = 16
  const arcSegs = Array.from({ length: 8 }, (_, i) => {
    const a1 = (i * 45 * Math.PI) / 180
    const a2 = ((i + 1) * 45 * Math.PI) / 180
    const x1i = half + Math.cos(a1) * r1, y1i = half + Math.sin(a1) * r1
    const x2i = half + Math.cos(a2) * r1, y2i = half + Math.sin(a2) * r1
    const x1o = half + Math.cos(a1) * r2, y1o = half + Math.sin(a1) * r2
    const x2o = half + Math.cos(a2) * r2, y2o = half + Math.sin(a2) * r2
    return `<line x1="${x1i}" y1="${y1i}" x2="${x2i}" y2="${y2i}" stroke-width="0.8" stroke-linecap="round"/>
            <line x1="${x1o}" y1="${y1o}" x2="${x2o}" y2="${y2o}" stroke-width="0.8" stroke-linecap="round"/>`
  }).join('')

  const div = document.createElement('div')
  div.id = 'cursor-web-burst'
  div.style.cssText = `position:fixed;pointer-events:none;z-index:9998;
    left:${x - half}px;top:${y - half}px;width:${size}px;height:${size}px;
    animation:webBurstAnim 0.45s ease forwards;`
  div.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">
    <g stroke="#e63946" opacity="0.9">${spokes}</g>
    <g stroke="rgba(255,255,255,0.5)">${arcSegs}</g>
  </svg>`
  document.body.appendChild(div)
  setTimeout(() => div.remove(), 460)
}

export default function CustomCursor() {
  const cursorRef = useRef(null)
  const stateRef = useRef('default')

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    const cursor = cursorRef.current
    if (!cursor) return

    let raf = null
    let mx = -200, my = -200

    function moveCursor(e) {
      mx = e.clientX; my = e.clientY
      if (!raf) {
        raf = requestAnimationFrame(() => {
          cursor.style.transform = `translate(${mx}px,${my}px)`
          raf = null
        })
      }
    }

    function getState(el) {
      if (!el) return 'default'
      if (el.closest('a, button, [role="button"], input, select, textarea, label, li, [data-no-text-cursor]')) {
        if (el.closest('a')) return 'link'
        return 'default'
      }
      const textTags = ['P', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'TD', 'TH', 'DIV']
      // Only pure text containers — check if element has direct text content
      if (textTags.includes(el.tagName)) {
        const hasText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())
        if (hasText) return 'text'
      }
      return 'default'
    }

    function updateState(e) {
      const s = getState(e.target)
      if (s !== stateRef.current) { stateRef.current = s; renderCursor(s) }
    }

    function renderCursor(state) {
      if (state === 'link') cursor.innerHTML = SPIDER_SVG
      else if (state === 'text') cursor.innerHTML = IBEAM_SVG
      else cursor.innerHTML = ARROW_SVG
    }

    function handleClick(e) { spawnWebBurst(e.clientX, e.clientY) }

    renderCursor('default')
    document.addEventListener('mousemove', moveCursor, { passive: true })
    document.addEventListener('mouseover', updateState, { passive: true })
    document.addEventListener('click', handleClick)

    return () => {
      document.removeEventListener('mousemove', moveCursor)
      document.removeEventListener('mouseover', updateState)
      document.removeEventListener('click', handleClick)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  if (!window.matchMedia('(pointer: fine)').matches) return null
  return <div id="custom-cursor" ref={cursorRef} style={{ position: 'fixed', top: 0, left: 0, pointerEvents: 'none', zIndex: 9999, willChange: 'transform' }} />
}
