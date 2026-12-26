<template>
  <div class="trend" :class="{ tall }">
    <svg
      class="spark"
      :class="{ interactive: !!trend }"
      :viewBox="`0 0 ${W} ${H}`"
      preserveAspectRatio="none"
      aria-hidden="true"
      @mousemove="onMove"
      @mouseleave="hover = null"
      @click.stop="onClick"
    >
      <template v-if="hasSpark">
        <path :d="area" class="spark-area" :class="`tone-${tone}`" />
        <path :d="line" class="spark-line" :class="`tone-${tone}`" />
      </template>
      <template v-else>
        <line class="baseline" x1="0" :x2="W" :y1="H - 0.5" :y2="H - 0.5" />
        <g v-for="(seg, i) in segments" :key="i" :class="`tone-${statusMeta(seg.status).tone}`">
          <rect class="spark-area" :x="x(seg.from)" :y="level(seg.status)" :width="x(seg.to) - x(seg.from)" :height="H - level(seg.status)" />
          <line class="spark-line" :x1="x(seg.from)" :x2="x(seg.to)" :y1="level(seg.status)" :y2="level(seg.status)" />
        </g>
      </template>
      <line v-if="hover" class="cursor" :x1="hover.x" :x2="hover.x" y1="0" :y2="H" />
    </svg>
    <span class="spark-value" :class="{ faint: valueFaint }" :title="valueTitle">{{ value }}<span v-if="isUptime" class="up"> up</span></span>

    <Teleport to="body">
      <div v-if="hover" class="trend-tip" :style="{ left: `${hover.clientX}px`, top: `${hover.clientY}px` }">
        <div class="tip-time">{{ hover.time }}</div>
        <div class="tip-main">
          <span v-if="hover.status" class="status-pill" :class="`tone-${statusMeta(hover.status).tone}`">{{ statusMeta(hover.status).label }}</span>
          <span v-else-if="hover.value === undefined" class="faint">No results</span>
          <span v-if="hover.value !== undefined">{{ trend?.metric }} <b>{{ formatMetric(hover.value, trend?.metric) }}</b></span>
        </div>
        <div class="tip-hint">Click to open in history</div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { statusMeta } from '@/utils/status'
import { BARS, formatAvailability, rangeMs, type Trend } from '@/utils/trend'
import { formatMetric } from '@/utils/units'

const props = defineProps<{ trend: Trend | undefined; tone: string; output: string; mode?: 'auto' | 'status'; tall?: boolean }>()
const emit = defineEmits<{ pick: [time: number] }>()

const W = 600
const H = 24
const x = (slot: number) => (slot / BARS) * W

const hasSpark = computed(() => props.mode !== 'status' && !!props.trend?.spark && props.trend.spark.length > 1)

// Consecutive slots with the same status merged into one segment.
const segments = computed(() => {
  const out: { status: string; from: number; to: number }[] = []
  ;(props.trend?.bars ?? []).forEach((s, i) => {
    if (!s) return
    const last = out[out.length - 1]
    if (last && last.status === s && last.to === i) last.to = i + 1
    else out.push({ status: s, from: i, to: i + 1 })
  })
  return out
})

// Health as height: OK at the top, problems lower.
function level(status: string): number {
  switch (statusMeta(status).tone) {
    case 'ok': return 2
    case 'pending':
    case 'stale': return H * 0.35
    case 'warning': return H * 0.35
    default: return H * 0.55
  }
}

const coords = computed(() => {
  const v = props.trend?.spark ?? []
  const lo = Math.min(...v), hi = Math.max(...v)
  const span = hi - lo
  return v.map((y, i) => [(i / (v.length - 1)) * W, span ? H - 2 - ((y - lo) / span) * (H - 4) : H / 2] as const)
})
const line = computed(() => coords.value.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(''))
const area = computed(() => coords.value.length ? `${line.value}L${W},${H}L0,${H}Z` : '')

const value = computed(() => {
  const t = props.trend
  if (!t) return '—'
  return hasSpark.value ? formatMetric(t.last, t.metric) : formatAvailability(t.availability)
})
const isUptime = computed(() => !!props.trend && !hasSpark.value && props.trend.availability !== null)
const valueFaint = computed(() => !props.trend || (!hasSpark.value && props.trend.availability === null))
const valueTitle = computed(() => {
  const t = props.trend
  if (!t) return props.output
  if (hasSpark.value) {
    return `${t.metric} over ${t.range}: ${formatMetric(Math.min(...t.spark!), t.metric)} – ${formatMetric(Math.max(...t.spark!), t.metric)}\n${props.output}`
  }
  return `${t.range}: ${t.availability === null ? 'no results' : `${formatAvailability(t.availability)} of ${t.total} results OK`}\n${props.output}`
})

const hover = ref<{ x: number; clientX: number; clientY: number; time: string; status?: string; value?: number; pick: number } | null>(null)

const timeFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const shortTime = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

function onMove(e: MouseEvent) {
  const t = props.trend
  if (!t) return
  const rect = (e.currentTarget as SVGElement).getBoundingClientRect()
  const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
  const pos = { clientX: e.clientX, clientY: rect.top }
  if (hasSpark.value && t.sparkTimes) {
    const i = Math.round(frac * (t.spark!.length - 1))
    const time = t.sparkTimes[i]!
    hover.value = { ...pos, x: (i / (t.spark!.length - 1)) * W, time: timeFmt.format(time), value: t.spark![i]!, pick: time + 1 }
    return
  }
  const ms = rangeMs(t.range), slotMs = ms / BARS
  const slot = Math.min(BARS - 1, Math.floor(frac * BARS))
  const from = t.end - ms + slot * slotMs, to = from + slotMs
  hover.value = {
    ...pos,
    x: x(slot + 0.5),
    time: `${timeFmt.format(from)} – ${shortTime.format(to)}`,
    status: t.bars[slot] ?? undefined,
    pick: to,
  }
}

function onClick() {
  if (hover.value) emit('pick', hover.value.pick)
}
</script>

<style scoped>
.trend { display: flex; align-items: center; gap: 10px; height: 26px; width: 100%; min-width: 0; }
.spark { flex: 1 1 auto; min-width: 0; width: 100%; height: 26px; overflow: visible; }
.spark.interactive { cursor: pointer; }
.tall { height: 44px; }
.tall .spark { height: 44px; }
.spark-line { fill: none; stroke-linecap: round; stroke: var(--tone); stroke-width: 1.5; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
.spark-area { fill: var(--tone-bg); stroke: none; }
g:not(.tone-ok) > .spark-area { fill: color-mix(in srgb, var(--tone) 40%, transparent); }
g:not(.tone-ok) > .spark-line { stroke-width: 2; }
.spark-value { flex: 0 0 72px; text-align: right; font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--text); white-space: nowrap; }
.spark-value.faint { color: var(--text-3); }
.baseline { stroke: var(--border-strong); stroke-width: 1; stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; }
.cursor { stroke: var(--text-2); stroke-width: 1; vector-effect: non-scaling-stroke; }
.up { color: var(--text-3); font-weight: 400; }
</style>

<style>
.trend-tip {
  position: fixed; z-index: 3000; transform: translate(-50%, calc(-100% - 8px)); pointer-events: none;
  padding: 7px 10px; border-radius: 6px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--text); box-shadow: 0 6px 20px rgb(0 0 0 / 0.18);
  font-size: 12px; white-space: nowrap;
}
.trend-tip .tip-time { color: var(--text-2); font-variant-numeric: tabular-nums; }
.trend-tip .tip-main { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.trend-tip .tip-main b { font-weight: 600; font-variant-numeric: tabular-nums; }
.trend-tip .tip-hint { margin-top: 5px; color: var(--text-3); font-size: 11px; }
.trend-tip .faint { color: var(--text-3); }
</style>
