import { useEffect, useRef, useState } from 'react'

import { usePerfStore } from '@renderer/store/use-perf-store'
import { effectiveDpr } from '@shared/perf'

const WINDOW_MS = 500

interface Snapshot {
  pointerType: string
  rate: number
  lagP50: number
  lagP95: number
  coalesced: number
  frameP50: number
  fps: number
  canvas: string
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))
  return sorted[index]
}

/**
 * 触摸诊断 HUD：只读采样，不改动任何绘制路径。
 * 数字的含义——
 * - 报点率：面板/系统每秒真正抛给我们多少个原始点，30/60/120 直接对应手感上限；
 * - 排队：事件时间戳到我们的回调之间隔了多久，>1 帧说明主线程被堵住；
 * - 合帧：一帧里被合并了几个点，>1 说明帧率低于报点率；
 * - 帧间隔：p50 16.7=60Hz，33=30Hz（大屏跑 30Hz 时这里一定露馅）。
 */
export function TouchHud(): JSX.Element | null {
  const enabled = usePerfStore((state) => state.perf.touchHud)
  const cap = usePerfStore((state) => state.perf.renderScaleCap)
  const [data, setData] = useState<Snapshot | null>(null)
  const timer = useRef(0)

  useEffect(() => {
    if (!enabled) {
      setData(null)
      return undefined
    }

    let events = 0
    let pointerType = '—'
    const lag: number[] = []
    const coalesced: number[] = []
    const frames: number[] = []
    let lastFrameAt = performance.now()

    const onPointer = (event: PointerEvent): void => {
      events += 1
      pointerType = event.pointerType || '—'
      lag.push(Math.max(0, performance.now() - event.timeStamp))
      const samples = event.getCoalescedEvents ? event.getCoalescedEvents() : [event]
      coalesced.push(samples.length)
    }

    let raf = 0
    const frame = (): void => {
      raf = requestAnimationFrame(frame)
      const now = performance.now()
      const gap = now - lastFrameAt
      lastFrameAt = now
      if (gap > 0 && gap < 500) frames.push(gap)
    }

    window.addEventListener('pointerrawupdate', onPointer as EventListener, true)
    window.addEventListener('pointermove', onPointer as EventListener, true)
    raf = requestAnimationFrame(frame)

    timer.current = window.setInterval(() => {
      const seconds = WINDOW_MS / 1000
      const dpr = effectiveDpr(window.devicePixelRatio || 1, cap)
      const canvasPx = `${Math.round(window.innerWidth * dpr)}×${Math.round(
        window.innerHeight * dpr
      )}`
      const frameP50 = percentile(frames, 0.5)
      setData({
        pointerType,
        rate: Math.round(events / seconds / 2),
        lagP50: percentile(lag, 0.5),
        lagP95: percentile(lag, 0.95),
        coalesced: coalesced.length
          ? Number(
              (coalesced.reduce((sum, value) => sum + value, 0) / coalesced.length).toFixed(2)
            )
          : 0,
        frameP50,
        fps: frameP50 > 0 ? Math.round(1000 / frameP50) : 0,
        canvas: canvasPx
      })
      events = 0
      lag.length = 0
      coalesced.length = 0
      frames.length = 0
    }, WINDOW_MS)

    return () => {
      window.removeEventListener('pointerrawupdate', onPointer as EventListener, true)
      window.removeEventListener('pointermove', onPointer as EventListener, true)
      cancelAnimationFrame(raf)
      window.clearInterval(timer.current)
    }
  }, [enabled, cap])

  if (!enabled) return null

  const rows: Array<[string, string]> = [
    ['指针', data?.pointerType ?? '—'],
    ['报点', `${data?.rate ?? 0} Hz`],
    ['排队', `${(data?.lagP50 ?? 0).toFixed(1)} / ${(data?.lagP95 ?? 0).toFixed(1)} ms`],
    ['合帧', `${data?.coalesced ?? 0} 点/帧`],
    ['帧', `${(data?.frameP50 ?? 0).toFixed(1)} ms · ${data?.fps ?? 0} fps`],
    ['画布', data?.canvas ?? '—']
  ]

  return (
    <div className="pointer-events-none fixed left-3 top-3 z-50 rounded-lg border border-white/12 bg-black/65 px-3 py-2 font-mono text-[10px] leading-4 text-white/80 backdrop-blur-sm">
      <div className="mb-1 text-[10px] font-semibold tracking-wide text-white/55">TOUCH HUD</div>
      {rows.map(([key, value]) => (
        <div key={key} className="flex gap-3 tabular-nums">
          <span className="w-8 shrink-0 text-white/45">{key}</span>
          <span className="flex-1 text-right">{value}</span>
        </div>
      ))}
    </div>
  )
}
