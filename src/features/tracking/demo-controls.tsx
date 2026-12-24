import { FlaskConical } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { demoScenarios } from '@/data'
import type { DemoScenario, DemoScenarioKey } from '@/types/tracking'

interface DemoControlsProps {
  current: DemoScenarioKey
  busy: boolean
  onChooseScenario: (scenario: DemoScenario) => void
  onSimulateRefreshFailure: () => void
  onSimulateExpiry: () => void
}

/** Demo-only switches for scenarios and failure states. Not part of the customer UI. */
export function DemoControls({ current, busy, onChooseScenario, onSimulateRefreshFailure, onSimulateExpiry }: DemoControlsProps) {
  return (
    <section
      aria-label="ทดลองสถานะตัวอย่าง"
      className="flex flex-col gap-5 rounded-[20px] border border-dashed border-input bg-muted/70 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex items-center gap-3">
        <FlaskConical size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-medium text-foreground">ลองดูสถานะอื่น ๆ</h2>
          <p className="text-xs text-muted-foreground">สลับข้อมูลเพื่อสำรวจหน้าตาเว็บไซต์</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {demoScenarios.map((scenario) => {
          const selected = scenario.key === current
          return (
            <Button
              key={scenario.key}
              size="sm"
              variant={selected ? 'default' : 'outline'}
              aria-pressed={selected}
              disabled={busy}
              onClick={() => onChooseScenario(scenario)}
            >
              {scenario.label}
            </Button>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
        <button type="button" className="text-muted-foreground underline underline-offset-4 hover:text-foreground disabled:opacity-50" disabled={busy} onClick={onSimulateRefreshFailure}>
          ทดลองกรณีโหลดไม่สำเร็จ
        </button>
        <button type="button" className="text-muted-foreground underline underline-offset-4 hover:text-foreground" onClick={onSimulateExpiry}>
          ทดลอง session หมดอายุ
        </button>
      </div>
    </section>
  )
}
