<script setup>
import { computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue';
import { Check, ChevronDown, Search } from 'lucide-vue-next';

const props = defineProps({
  modelValue: String,
  options: { type: Array, required: true },
  label: { type: String, required: true },
  id: { type: String, required: true },
  searchable: Boolean,
  variant: { type: String, default: 'garden' },
  note: String,
});
const emit = defineEmits(['update:modelValue']);
const trigger = ref(), menu = ref(), search = ref();
const expanded = ref(false), query = ref(''), cursor = ref(0), position = ref({});
const current = computed(() => props.options.find(option => option.value === props.modelValue));
const filtered = computed(() => props.options.filter(option => `${option.label} ${option.subtitle || ''}`.includes(query.value.trim())));

function reposition() {
  if (!expanded.value || !trigger.value) return;
  const rect = trigger.value.getBoundingClientRect();
  const width = Math.min(props.searchable ? 264 : 230, window.innerWidth - 24);
  const below = window.innerHeight - rect.bottom - 18;
  position.value = {
    left: `${Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))}px`,
    width: `${width}px`,
    ...(below >= 230 ? { top: `${rect.bottom + 9}px`, maxHeight: `${Math.min(430, below)}px` }
      : { bottom: `${window.innerHeight - rect.top + 9}px`, maxHeight: `${Math.max(120, rect.top - 24)}px` }),
  };
}
function close(returnFocus = false) {
  expanded.value = false;
  if (returnFocus) trigger.value?.focus();
}
async function show() {
  query.value = '';
  cursor.value = Math.max(0, props.options.findIndex(option => option.value === props.modelValue));
  expanded.value = true;
  reposition();
  await nextTick();
  if (props.searchable) search.value?.focus();
  else menu.value?.focus();
  reveal();
}
function select(option) {
  emit('update:modelValue', option.value);
  close(true);
}
function reveal() {
  menu.value?.querySelector(`[data-option-index="${cursor.value}"]`)?.scrollIntoView({ block: 'nearest' });
}
function onKey(event) {
  if (event.key === 'Escape') { event.preventDefault(); close(true); }
  else if (event.key === 'Tab') close(true);
  else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    cursor.value = event.key === 'Home' ? 0 : event.key === 'End' ? filtered.value.length - 1
      : Math.max(0, Math.min(filtered.value.length - 1, cursor.value + (event.key === 'ArrowDown' ? 1 : -1)));
    reveal();
  } else if (event.key === 'Enter' && filtered.value[cursor.value]) {
    event.preventDefault(); select(filtered.value[cursor.value]);
  }
}
function outside(event) {
  if (!trigger.value?.contains(event.target) && !menu.value?.contains(event.target)) close();
}
onMounted(() => {
  document.addEventListener('pointerdown', outside);
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', reposition, true);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside);
  window.removeEventListener('resize', reposition);
  window.removeEventListener('scroll', reposition, true);
});
onDeactivated(() => close());
</script>

<template>
  <button ref="trigger" type="button" :class="['select-trigger', `select-trigger--${variant}`, { expanded }]"
    role="combobox" :aria-label="label" :aria-expanded="expanded" :aria-controls="`${id}-list`" aria-haspopup="listbox"
    @click="expanded ? close() : show()" @keydown.down.prevent="show()" @keydown.up.prevent="show()">
    <span v-if="$slots.icon" class="select-trigger-icon"><slot name="icon"/></span>
    <span>{{current?.label || modelValue}}</span><ChevronDown class="select-chevron"/>
  </button>
  <Teleport to="body">
    <Transition name="select-menu">
      <div v-if="expanded" ref="menu" :class="['select-popover', `select-popover--${variant}`]" :style="position"
        tabindex="-1" @keydown="onKey">
        <div class="select-menu-heading">{{label}}</div>
        <div v-if="searchable" class="select-search"><Search/><input ref="search" v-model="query" aria-label="搜索城市"
          placeholder="搜索城市或省份" @input="cursor=0" :aria-controls="`${id}-list`"
          :aria-activedescendant="filtered.length ? `${id}-option-${cursor}` : undefined"/></div>
        <div :id="`${id}-list`" class="select-options" role="listbox" :aria-label="label"
          :aria-activedescendant="filtered.length ? `${id}-option-${cursor}` : undefined">
          <button v-for="(option,index) in filtered" :id="`${id}-option-${index}`" :key="option.value" :data-option-index="index"
            class="select-option" :class="{ selected:option.value===modelValue, highlighted:cursor===index }"
            role="option" :aria-selected="option.value===modelValue" tabindex="-1" @click="select(option)" @mouseenter="cursor=index">
            <span class="option-dot"/><span class="option-copy"><strong>{{option.label}}</strong><small v-if="option.subtitle">{{option.subtitle}}</small></span>
            <Check v-if="option.value===modelValue" class="option-check"/>
          </button>
          <p v-if="!filtered.length" class="select-empty">未找到匹配城市</p>
        </div>
        <p v-if="note" class="select-note">{{note}}</p>
      </div>
    </Transition>
  </Teleport>
</template>
