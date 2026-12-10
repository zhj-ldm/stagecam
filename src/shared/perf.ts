/**
 * 触摸 / 性能实验开关的契约与规整逻辑。
 * 主进程写设置、渲染进程读设置、单元测试都走这里，保证只有一份默认值与校验。
 */

export type InkSurfaceMode = 'desync' | 'sync'
export type InkDispatchMode = 'raw' | 'frame'
export type CoalesceMode = 'all' | 'last'
export type SmoothingLevel = 0 | 1 | 2

export interface PerfSettings {
  /** 画布上下文是否 desynchronized：绕过合成器直出，理论上更低延迟 */
  inkSurface: InkSurfaceMode
  /** 落笔调度：raw=收到 pointerrawupdate 立刻画；frame=攒到下一帧批量画 */
  inkDispatch: InkDispatchMode
  /** 一帧内被合并的采样点：all=逐段画（跟手）；last=只画最后一点（最省） */
  coalesce: CoalesceMode
  /** 笔迹平滑：0 折线（最低延迟）/ 1 中点二次（默认）/ 2 强平滑（更顺但更滞后） */
  smoothing: SmoothingLevel
  /** 渲染分辨率上限，0 = 跟随系统（4K@150% 时为 5760×3240） */
  renderScaleCap: number
  /** 书写期间暂停摄像头纹理上传，把 GPU 让给笔迹 */
  suspendVideoDuringInk: boolean
  /** 边缘防误触像素，0 = 关闭 */
  edgeGuard: number
  /** 显示触摸诊断 HUD */
  touchHud: boolean
}

export const PERF_DEFAULTS: PerfSettings = {
  inkSurface: 'desync',
  inkDispatch: 'raw',
  coalesce: 'all',
  smoothing: 1,
  renderScaleCap: 0,
  suspendVideoDuringInk: false,
  edgeGuard: 0,
  touchHud: false
}

const SCALE_CAPS = [0, 1, 1.5, 2]
const EDGE_GUARDS = [0, 16, 32, 48]

/** 把磁盘上/界面上来的任意值收敛到合法取值，避免旧配置把渲染打崩 */
export function normalizePerf(input?: Partial<PerfSettings> | null): PerfSettings {
  const raw = input ?? {}
  return {
    inkSurface: raw.inkSurface === 'sync' ? 'sync' : 'desync',
    inkDispatch: raw.inkDispatch === 'frame' ? 'frame' : 'raw',
    coalesce: raw.coalesce === 'last' ? 'last' : 'all',
    smoothing:
      raw.smoothing === 0 || raw.smoothing === 2 ? (raw.smoothing as SmoothingLevel) : 1,
    renderScaleCap: SCALE_CAPS.includes(Number(raw.renderScaleCap))
      ? Number(raw.renderScaleCap)
      : 0,
    suspendVideoDuringInk: raw.suspendVideoDuringInk === true,
    edgeGuard: EDGE_GUARDS.includes(Number(raw.edgeGuard)) ? Number(raw.edgeGuard) : 0,
    touchHud: raw.touchHud === true
  }
}

/** 实际使用的设备像素比：受 renderScaleCap 限制 */
export function effectiveDpr(devicePixelRatio: number, cap: number): number {
  const base = devicePixelRatio > 0 ? devicePixelRatio : 1
  if (!cap || cap <= 0) return base
  return Math.min(base, cap)
}
