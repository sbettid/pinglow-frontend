<template>
  <span v-if="next !== null" class="next" :class="{ due: progress >= 1 }" :title="title">
    <span class="pie" :style="{ '--p': progress }" />
    <span class="label">{{ formatUntil(next, now) }}</span>
  </span>
  <span v-else class="faint">—</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatDateTime, formatUntil, nextRun } from '@/utils/Datetime'

const props = defineProps<{ check: { passive?: boolean; interval?: number | null; timestamp: string | null }; now: number }>()

const next = computed(() => nextRun(props.check))
const progress = computed(() => {
  if (next.value === null || !props.check.interval) return 0
  const elapsed = props.now - new Date(props.check.timestamp!).getTime()
  return Math.min(1, Math.max(0, elapsed / (props.check.interval * 1000)))
})
const title = computed(() => next.value === null ? '' : `Next run ${formatDateTime(new Date(next.value).toISOString())}`)
</script>

<style scoped>
.next { display: inline-flex; align-items: center; justify-content: flex-end; gap: 7px; }
.pie {
  flex: 0 0 auto; width: 15px; height: 15px; border-radius: 50%;
  background: conic-gradient(color-mix(in srgb, var(--accent) 75%, transparent) calc(var(--p) * 1turn), var(--border) 0);
  box-shadow: 0 0 0 1px var(--border-strong);
}
.due .pie { background: var(--accent); box-shadow: none; animation: pulse 1.6s ease-in-out infinite; }
.due .label { color: var(--text-2); }
.label { font-variant-numeric: tabular-nums; }
.faint { color: var(--text-3); }
@keyframes pulse { 50% { opacity: 0.45; } }
</style>
