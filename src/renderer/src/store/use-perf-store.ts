import { create } from 'zustand'

import { normalizePerf, PERF_DEFAULTS, type PerfSettings } from '@shared/perf'

interface PerfState {
  perf: PerfSettings
  /** 整体替换（设置面板与启动引导都走这里） */
  setPerf: (perf: PerfSettings) => void
  patchPerf: (patch: Partial<PerfSettings>) => PerfSettings
}

export const usePerfStore = create<PerfState>((set, get) => ({
  perf: { ...PERF_DEFAULTS },
  setPerf: (perf) => set({ perf: normalizePerf(perf) }),
  patchPerf: (patch) => {
    const next = normalizePerf({ ...get().perf, ...patch })
    set({ perf: next })
    return next
  }
}))

/** 非 React 代码（笔迹引擎、指针钩子）用的同步读取入口 */
export function getPerf(): PerfSettings {
  return usePerfStore.getState().perf
}
