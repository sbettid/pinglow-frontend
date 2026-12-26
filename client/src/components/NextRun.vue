<template>
  <span v-if="next !== null" class="next" :class="{ due }" :title="title">
    <span class="label">{{ formatUntil(next, now) }}</span>
    <span class="pie" :style="{ '--p': progress, animationDelay: phase }" />
  </span>
  <span v-else class="faint">—</span>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatDateTime, formatUntil, nextRun } from '@/utils/Datetime'

const props = defineProps<{ check: { passive?: boolean; interval?: number | null; timestamp: string | null }; now: number }>()

const next = computed(() => nextRun(props.check))
const progress = computed(() => {
  if (next.value === null || !props.check.interval) return 0
  const elapsed = props.now - new Date(props.check.timestamp!).getTime()
  return Math.min(1, Math.max(0, elapsed / (props.check.interval * 1000)))
})
const due = computed(() => progress.value >= 1)

// Pulses start when each row becomes due; offset them by the wall clock so every due pie pulses in step.
const PULSE_MS = 1600
const phase = ref('0ms')
watch(due, d => { if (d) phase.value = `-${Date.now() % PULSE_MS}ms` }, { immediate: true })

const title = computed(() => next.value === null ? '' : `Next run ${formatDateTime(new Date(next.value).toISOString())}`)
</script>

<style scoped>
.next { display: inline-flex; align-items: center; justify-content: flex-end; gap: 7px; }
.pie {
  flex: 0 0 auto; width: 15px; height: 15px; border-radius: 50%;
  background: conic-gradient(color-mix(in srgb, var(--accent) 75%, transparent) calc(var(--p) * 1turn), var(--border) 0);
  box-shadow: 0 0 0 1px var(--border-strong);
}
.due .pie { background: var(--accent); box-shadow: none; animation: pulse 1600ms ease-in-out infinite; }
.due .label { color: var(--text-2); }
.label { font-variant-numeric: tabular-nums; }
.faint { color: var(--text-3); }
@keyframes pulse { 50% { opacity: 0.45; } }
</style>
