import { useEffect, useState } from 'react'

import { Squircle } from '@renderer/components/Squircle'
import { Icon } from '@renderer/components/ui/Icon'
import { useAppStore } from '@renderer/store/use-app-store'
import { useCameraStore } from '@renderer/store/use-camera-store'
import { useGalleryStore } from '@renderer/store/use-gallery-store'
import { usePerfStore } from '@renderer/store/use-perf-store'
import type { PerfSettings } from '@shared/perf'
import type { AppInfo, AppSettings } from '@shared/types'

interface SettingsSheetProps {
  onSelectDevice: (deviceId: string) => Promise<void>
}

function Row({
  title,
  description,
  children
}: {
  title: string
  description?: string
  children: React.ReactNode
}): JSX.Element {
  return (
    <div className="border-b border-white/6 py-3.5 last:border-none">
      <div className="mb-2 text-[13px] text-ink-1">{title}</div>
      {description ? <div className="mb-2 text-[11px] leading-5 text-ink-4">{description}</div> : null}
      {children}
    </div>
  )
}


function Choices<T extends string | number>({
  label,
  hint,
  value,
  options,
  onChange
}: {
  label: string
  hint?: string
  value: T
  options: Array<{ value: T; text: string }>
  onChange: (value: T) => void
}): JSX.Element {
  return (
    <div className="flex items-center gap-3">
      <div className="w-[104px] shrink-0">
        <div className="text-[12px] text-ink-2">{label}</div>
        {hint ? <div className="text-[10px] leading-4 text-ink-4">{hint}</div> : null}
      </div>
      <div className="relative flex h-8 flex-1 overflow-hidden">
        <Squircle radius={10} className="absolute inset-0 bg-white/6" />
        {options.map((option) => {
          const active = option.value === value
          return (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={`relative flex h-full flex-1 items-center justify-center text-[11px] font-semibold transition-colors ${
                active ? 'text-ink-1' : 'text-ink-3'
              }`}
            >
              {option.text}
              {active ? <Squircle radius={10} className="absolute inset-0 -z-10 bg-white/18" /> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function SwitchRow({
  label,
  hint,
  value,
  onChange
}: {
  label: string
  hint?: string
  value: boolean
  onChange: (value: boolean) => void
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className="flex w-full items-center gap-3 text-left"
    >
      <div className="flex-1">
        <div className="text-[12px] text-ink-2">{label}</div>
        {hint ? <div className="text-[10px] leading-4 text-ink-4">{hint}</div> : null}
      </div>
      <div
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
          value ? 'border-transparent bg-[#3B82F6]' : 'border-white/18 bg-white/12'
        }`}
      >
        <div
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all"
          style={{ left: value ? 22 : 2 }}
        />
      </div>
    </button>
  )
}

export function SettingsSheet({ onSelectDevice }: SettingsSheetProps): JSX.Element | null {
  const open = useGalleryStore((state) => state.settingsOpen)
  const setOpen = useGalleryStore((state) => state.setSettingsOpen)
  const loadGallery = useGalleryStore((state) => state.load)
  const devices = useCameraStore((state) => state.devices)
  const activeId = useCameraStore((state) => state.activeId)

  const perf = usePerfStore((state) => state.perf)
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    if (!open) return
    void window.api.settings.get().then(setSettings)
    void window.api.app.info().then(setInfo)
  }, [open])

  if (!open) return null

  const patch = async (value: Partial<AppSettings>): Promise<void> => {
    const next = await window.api.settings.patch(value)
    setSettings(next)
  }

  const patchPerf = async (change: Partial<PerfSettings>): Promise<void> => {
    const next = usePerfStore.getState().patchPerf(change)
    setSettings(await window.api.settings.patch({ perf: next }))
  }

  const changeDir = async (): Promise<void> => {
    const dir = await window.api.settings.pickGalleryDir()
    if (!dir) return
    await patch({ galleryDir: dir })
    await loadGallery()
  }

  const reset = async (): Promise<void> => {
    const next = await window.api.settings.reset()
    setSettings(next)
    usePerfStore.getState().setPerf(next.perf)
    useAppStore.getState().setPenColor(next.penColor)
    useAppStore.getState().setPenWidth(next.penWidth)
    useAppStore.getState().setEraserWidth(next.eraserWidth)
    await loadGallery()
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-[3px]"
      onPointerDown={() => setOpen(false)}
    >
      <div onPointerDown={(event) => event.stopPropagation()}>
        <Squircle radius={28} className="glass-panel max-h-[84vh] w-[520px] overflow-y-auto px-6 py-5 shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[15px] text-ink-1">设置</span>
            <button
              type="button"
              aria-label="关闭设置"
              onClick={() => setOpen(false)}
              className="grid h-8 w-8 place-items-center text-ink-3 transition-colors hover:text-ink-1"
            >
              <Icon name="close" size={18} />
            </button>
          </div>

          <Row
            title="界面模式"
            description="普通模式：完整底栏（浏览/批注、画笔、橡皮、旋转、锁定、拍照）。特供模式：配合讯飞自带画笔，只保留锁定 / 旋转 / 拍照 / 退出。"
          >
            <div className="relative flex h-10 overflow-hidden">
              <Squircle radius={12} className="absolute inset-0 bg-white/8" />
              {(['normal', 'sped'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={(settings?.uiMode ?? 'sped') === value}
                  onClick={() => {
                    useAppStore.getState().setUiMode(value)
                    void patch({ uiMode: value })
                  }}
                  className={`relative flex h-full w-1/2 items-center justify-center text-[12px] font-semibold transition-colors ${
                    (settings?.uiMode ?? 'sped') === value ? 'text-ink-1' : 'text-ink-3'
                  }`}
                >
                  {value === 'normal' ? '普通模式' : '特供模式'}
                  {(settings?.uiMode ?? 'sped') === value ? (
                    <Squircle radius={12} className="absolute inset-0 -z-10 bg-white/18" />
                  ) : null}
                </button>
              ))}
            </div>
          </Row>


          <Row
            title="触摸与性能（实验）"
            description="逐个开关拿到大屏上试，配合「触摸诊断 HUD」看数字变化。默认值就等于当前表现，任何一项都可以随时调回。"
          >
            <div className="space-y-2.5">
              <Choices
                label="画布低延迟"
                hint="直出=绕过合成器"
                value={perf.inkSurface}
                options={[
                  { value: 'desync', text: '直出' },
                  { value: 'sync', text: '常规' }
                ]}
                onChange={(value) => void patchPerf({ inkSurface: value })}
              />
              <Choices
                label="落笔调度"
                hint="攒帧=每帧画一次"
                value={perf.inkDispatch}
                options={[
                  { value: 'raw', text: '即时' },
                  { value: 'frame', text: '攒帧' }
                ]}
                onChange={(value) => void patchPerf({ inkDispatch: value })}
              />
              <Choices
                label="合帧采样"
                hint="只取末点=最省"
                value={perf.coalesce}
                options={[
                  { value: 'all', text: '全部' },
                  { value: 'last', text: '末点' }
                ]}
                onChange={(value) => void patchPerf({ coalesce: value })}
              />
              <Choices
                label="笔迹平滑"
                hint="越平滑越滞后"
                value={perf.smoothing}
                options={[
                  { value: 0, text: '折线' },
                  { value: 1, text: '标准' },
                  { value: 2, text: '强' }
                ]}
                onChange={(value) => void patchPerf({ smoothing: value })}
              />
              <Choices
                label="分辨率上限"
                hint="4K@150% 很吃填充"
                value={perf.renderScaleCap}
                options={[
                  { value: 0, text: '原生' },
                  { value: 1, text: '1x' },
                  { value: 1.5, text: '1.5x' },
                  { value: 2, text: '2x' }
                ]}
                onChange={(value) => void patchPerf({ renderScaleCap: value })}
              />
              <Choices
                label="边缘防误触"
                hint="单位：屏幕像素"
                value={perf.edgeGuard}
                options={[
                  { value: 0, text: '关' },
                  { value: 16, text: '16' },
                  { value: 32, text: '32' },
                  { value: 48, text: '48' }
                ]}
                onChange={(value) => void patchPerf({ edgeGuard: value })}
              />
              <SwitchRow
                label="书写时暂停摄像头刷新"
                hint="把 GPU 全给笔迹，松笔立刻恢复"
                value={perf.suspendVideoDuringInk}
                onChange={(value) => void patchPerf({ suspendVideoDuringInk: value })}
              />
              <SwitchRow
                label="触摸诊断 HUD"
                hint="报点率 / 事件排队 / 帧间隔，左上角实时显示"
                value={perf.touchHud}
                onChange={(value) => void patchPerf({ touchHud: value })}
              />
            </div>
          </Row>

          <Row title="相册存储位置" description="新拍的照片会写入该目录，已有照片不会被移动。">
            <div className="flex items-center gap-2">
              <div className="flex-1 truncate rounded-md bg-white/6 px-2.5 py-2 text-[12px] text-ink-2">
                {settings?.galleryDir ?? '读取中…'}
              </div>
              <button
                type="button"
                onClick={() => void changeDir()}
                className="rounded-md bg-white/10 px-2.5 py-2 text-[12px] text-ink-1 transition-colors hover:bg-white/16"
              >
                更改
              </button>
              <button
                type="button"
                aria-label="在文件管理器中打开"
                onClick={() => void window.api.app.openGalleryDir()}
                className="grid h-9 w-9 place-items-center rounded-md bg-white/10 text-ink-2 transition-colors hover:bg-white/16 hover:text-ink-1"
              >
                <Icon name="folder" size={16} />
              </button>
            </div>
          </Row>

          <Row title="摄像头" description="启动时自动选择展台设备；接多路摄像头时可在此切换。">
            <select
              value={activeId ?? ''}
              onChange={(event) => void onSelectDevice(event.target.value)}
              className="w-full rounded-md bg-white/8 px-2.5 py-2 text-[12px] text-ink-1 outline-none"
            >
              {devices.length === 0 ? <option value="">未检测到设备</option> : null}
              {devices.map((device) => (
                <option key={device.deviceId} value={device.deviceId} className="bg-[#14161b]">
                  {device.label}
                </option>
              ))}
            </select>
          </Row>

          <Row title="画笔默认" description="颜色与粗细会随使用自动记忆。">
            <div className="flex items-center gap-3 text-[12px] text-ink-2">
              <span className="tabular-nums">粗细 {settings?.penWidth ?? '—'} px</span>
              <span className="tabular-nums">橡皮 {settings?.eraserWidth ?? '—'} px</span>
              <button
                type="button"
                onClick={() => void reset()}
                className="ml-auto rounded-md bg-white/10 px-2.5 py-1.5 text-[12px] text-ink-2 transition-colors hover:bg-white/16 hover:text-ink-1"
              >
                恢复默认
              </button>
            </div>
          </Row>

          <Row title="关于">
            <div className="space-y-1 text-[11px] leading-5 text-ink-3">
              <p>版本 {info?.version ?? '—'} · {info?.platform ?? '—'}</p>
              <p>摄像头协议：UVC 标准视频类，系统相机可直接识别</p>
              <p className="truncate">默认目录 {info?.defaultGalleryDir ?? '—'}</p>
            </div>
          </Row>
        </Squircle>
      </div>
    </div>
  )
}
