<template>
  <div class="output-block" :class="{ boxed, collapsed: long && !expanded }">
    <pre class="mono text">{{ shown }}</pre>
    <div class="actions">
      <button v-if="long" class="btn ghost small" @click.stop="expanded = !expanded">
        <v-icon :icon="expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="14" /> {{ expanded ? 'Less' : 'More' }}
      </button>
      <button class="btn ghost small icon-btn" :title="copied ? 'Copied' : 'Copy output'" @click.stop="copy">
        <v-icon :icon="copied ? 'mdi-check' : 'mdi-content-copy'" size="13" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ text: string | null | undefined; boxed?: boolean; lines?: number }>(), { boxed: false, lines: 3 })

const expanded = ref(false)
const copied = ref(false)

// JSON output is shown indented.
const pretty = computed(() => {
  const t = (props.text ?? '').trim()
  if (!t) return '—'
  if (/^[[{]/.test(t)) {
    try { return JSON.stringify(JSON.parse(t), null, 2) } catch { /* not JSON */ }
  }
  return t
})
const long = computed(() => pretty.value.split('\n').length > props.lines || pretty.value.length > props.lines * 110)
const shown = computed(() => {
  if (!long.value || expanded.value) return pretty.value
  const head = pretty.value.split('\n').slice(0, props.lines).join('\n')
  return head.length > props.lines * 110 ? `${head.slice(0, props.lines * 110)}…` : `${head}…`
})

watch(() => props.text, () => { expanded.value = false })

async function copy() {
  await navigator.clipboard?.writeText(props.text ?? '')
  copied.value = true
  window.setTimeout(() => { copied.value = false }, 1200)
}
</script>

<style scoped>
.output-block { position: relative; display: flex; align-items: flex-start; gap: 6px; min-width: 0; }
.output-block.boxed { padding: 10px 12px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface-2); }
.text { flex: 1 1 auto; min-width: 0; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12.5px; line-height: 1.5; color: var(--text); }
.actions { flex: 0 0 auto; display: flex; gap: 2px; opacity: 0; transition: opacity 0.12s; }
.output-block:hover .actions, .output-block:focus-within .actions, .collapsed .actions { opacity: 1; }
.small { height: 22px; padding: 0 6px; font-size: 11.5px; }
.icon-btn { width: 22px; padding: 0; justify-content: center; }
</style>
