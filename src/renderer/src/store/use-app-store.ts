import { create } from 'zustand'

import { clampView, fitView, zoomAt, type Rotation } from '@renderer/lib/geometry'
import type { UiMode } from '@shared/types'
import type { InkTool, Stroke } from '@renderer/lib/ink'

export type AppMode = 'browse' | 'annotate'

export interface PhotoDoc {
  id: string
  fileName: string
  label: string
  bitmap: ImageBitmap
}

interface AppState {
  mode: AppMode
  tool: InkTool
  penColor: string
  penWidth: number
  eraserWidth: number
  /** 画面旋转，每次点击 +90° 循环 */
  rotation: Rotation
  /** 界面模式：特供模式只留旋转/锁定/拍照/退出，且固定在浏览（不可批注） */
  uiMode: UiMode
  /** 是否正在书写（只在一笔开始/结束时翻转，不参与逐点更新） */
  inking: boolean

  videoEl: HTMLVideoElement | null
  frozen: ImageBitmap | null
  photo: PhotoDoc | null

  view: { scale: number; x: number; y: number }
  strokesByDoc: Record<string, Stroke[]>
  inkVersion: number

  setMode: (mode: AppMode) => void
  setTool: (tool: InkTool) => void
  setPenColor: (color: string) => void
  setPenWidth: (width: number) => void
  setEraserWidth: (width: number) => void
  rotate: () => void
  setRotation: (rotation: Rotation) => void
  setUiMode: (uiMode: UiMode) => void
  setVideoEl: (el: HTMLVideoElement | null) => void
  setInking: (inking: boolean) => void

  freeze: () => Promise<void>
  unfreeze: () => void
  openPhoto: (doc: PhotoDoc) => void
  backToLive: () => void

  setView: (view: { scale: number; x: number; y: number }) => void
  resetView: () => void
  zoomBy: (factor: number, anchorX: number, anchorY: number) => void
  panBy: (dx: number, dy: number) => void

  /** 笔迹在收笔时一次性提交，书写过程中不触碰 store */
  commitStroke: (stroke: Stroke) => void
  undo: () => void
  eraseAll: () => void

  /** 当前用于绘制与取图的文档 key：live 与每张照片各自独立笔迹层 */
  docKey: () => string
  currentStrokes: () => Stroke[]
}

export const useAppStore = create<AppState>((set, get) => ({
  mode: 'browse',
  tool: 'pen',
  penColor: '#F53F3F',
  penWidth: 5,
  eraserWidth: 32,
  rotation: 0,
  uiMode: 'sped',
  inking: false,

  videoEl: null,
  frozen: null,
  photo: null,

  view: fitView(),
  strokesByDoc: {},
  inkVersion: 0,

  setMode: (mode) => {
    // 特供模式下不提供批注能力，书写交给系统自带画笔
    if (mode === 'annotate' && get().uiMode === 'sped') return
    set({ mode })
  },
  setTool: (tool) => set({ tool }),

  setPenColor: (penColor) => {
    set({ penColor, tool: 'pen' })
    void window.api.settings.patch({ penColor })
  },
  setPenWidth: (penWidth) => {
    set({ penWidth })
    void window.api.settings.patch({ penWidth })
  },
  setEraserWidth: (eraserWidth) => {
    set({ eraserWidth })
    void window.api.settings.patch({ eraserWidth })
  },

  rotate: () => {
    const next = (((get().rotation + 90) % 360) as Rotation)
    get().setRotation(next)
  },

  setRotation: (rotation) => {
    // 旋转后显示框宽高互换，旧的位移没有意义，直接回到适配视图
    set({ rotation, view: fitView() })
    void window.api.settings.patch({ rotation })
  },

  setUiMode: (uiMode) => {
    // 特供模式没有批注入口，必须回到浏览态，否则手势与底栏会不一致
    set({ uiMode, mode: uiMode === 'sped' ? 'browse' : get().mode })
    void window.api.settings.patch({ uiMode })
  },

  setVideoEl: (videoEl) => set({ videoEl }),

  setInking: (inking) => {
    if (get().inking === inking) return
    set({ inking })
  },

  freeze: async () => {
    const { videoEl, photo } = get()
    if (photo || !videoEl || videoEl.readyState < 2) return
    const bitmap = await createImageBitmap(videoEl)
    // 锁定只是定格画面，当前缩放/位置与批注必须原样保留
    set({ frozen: bitmap })
  },

  unfreeze: () => {
    set((state) => {
      state.frozen?.close()
      return { frozen: null }
    })
  },

  openPhoto: (doc) => {
    set((state) => {
      state.frozen?.close()
      return { photo: doc, frozen: null, view: fitView() }
    })
  },

  backToLive: () => {
    set((state) => {
      state.photo?.bitmap.close()
      return { photo: null, view: fitView() }
    })
  },

  setView: (view) => set({ view }),
  resetView: () => set({ view: fitView() }),

  zoomBy: (factor, anchorX, anchorY) => {
    const { view } = get()
    const viewport = viewportSize()
    const image = imageSize()
    if (!viewport) return
    const next = zoomAt(view, factor, anchorX, anchorY, image.w, image.h, viewport.w, viewport.h)
    set({ view: next })
  },

  panBy: (dx, dy) => {
    const { view, mode } = get()
    if (mode !== 'browse') return
    const viewport = viewportSize()
    const image = imageSize()
    if (!viewport) return
    const moved = { scale: view.scale, x: view.x + dx, y: view.y + dy }
    set({ view: clampView(moved, image.w, image.h, viewport.w, viewport.h) })
  },

  commitStroke: (stroke) => {
    const key = get().docKey()
    const list = get().strokesByDoc[key] ?? []
    set({
      strokesByDoc: { ...get().strokesByDoc, [key]: [...list, stroke] },
      inkVersion: get().inkVersion + 1
    })
  },

  undo: () => {
    const key = get().docKey()
    const list = get().strokesByDoc[key] ?? []
    if (list.length === 0) return
    set({
      strokesByDoc: { ...get().strokesByDoc, [key]: list.slice(0, -1) },
      inkVersion: get().inkVersion + 1
    })
  },

  eraseAll: () => {
    const key = get().docKey()
    set({
      strokesByDoc: { ...get().strokesByDoc, [key]: [] },
      inkVersion: get().inkVersion + 1
    })
  },

  docKey: () => {
    const { photo } = get()
    return photo ? `photo:${photo.id}` : 'live'
  },

  currentStrokes: () => {
    const key = get().docKey()
    return get().strokesByDoc[key] ?? []
  }
}))

/** 窗口尺寸在渲染层的单点来源，供各类手势计算使用 */
let viewportProvider: (() => { w: number; h: number } | null) | null = null
let imageProvider: (() => { w: number; h: number }) | null = null

export function setStageMetrics(
  viewport: () => { w: number; h: number } | null,
  image: () => { w: number; h: number }
): void {
  viewportProvider = viewport
  imageProvider = image
}

function viewportSize(): { w: number; h: number } | null {
  return viewportProvider ? viewportProvider() : null
}

function imageSize(): { w: number; h: number } {
  return imageProvider ? imageProvider() : { w: 1920, h: 1080 }
}
