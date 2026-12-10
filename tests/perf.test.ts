import { describe, expect, it } from 'vitest'

import { effectiveDpr, normalizePerf, PERF_DEFAULTS } from '../src/shared/perf'

describe('性能开关规整', () => {
  it('缺字段时回落到默认值', () => {
    expect(normalizePerf(undefined)).toEqual(PERF_DEFAULTS)
    expect(normalizePerf({})).toEqual(PERF_DEFAULTS)
  })

  it('非法值不会泄漏到渲染层', () => {
    const out = normalizePerf({
      inkSurface: 'glitch' as never,
      smoothing: 9 as never,
      renderScaleCap: 3,
      edgeGuard: 7,
      coalesce: 'half' as never
    })
    expect(out.inkSurface).toBe('desync')
    expect(out.smoothing).toBe(1)
    expect(out.renderScaleCap).toBe(0)
    expect(out.edgeGuard).toBe(0)
    expect(out.coalesce).toBe('all')
  })

  it('合法值原样保留', () => {
    const out = normalizePerf({
      inkSurface: 'sync',
      inkDispatch: 'frame',
      coalesce: 'last',
      smoothing: 0,
      renderScaleCap: 1.5,
      suspendVideoDuringInk: true,
      edgeGuard: 32,
      touchHud: true
    })
    expect(out).toEqual({
      inkSurface: 'sync',
      inkDispatch: 'frame',
      coalesce: 'last',
      smoothing: 0,
      renderScaleCap: 1.5,
      suspendVideoDuringInk: true,
      edgeGuard: 32,
      touchHud: true
    })
  })
})

describe('分辨率上限', () => {
  it('0 表示跟随系统', () => {
    expect(effectiveDpr(1.5, 0)).toBe(1.5)
    expect(effectiveDpr(2, 0)).toBe(2)
  })

  it('上限只降不升', () => {
    expect(effectiveDpr(1.5, 1)).toBe(1)
    expect(effectiveDpr(1.25, 2)).toBe(1.25)
    expect(effectiveDpr(2, 1.5)).toBe(1.5)
  })

  it('异常 dpr 兜底为 1', () => {
    expect(effectiveDpr(0, 0)).toBe(1)
    expect(effectiveDpr(Number.NaN, 0)).toBe(1)
  })
})
