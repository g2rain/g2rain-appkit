<template>
  <el-form-item :label="field.label" :required="field.required">
    <el-select
      v-if="isSelect"
      v-model="fieldValue"
      :placeholder="placeholder"
      :clearable="field.clearable ?? true"
      :filterable="field.filterable ?? true"
      v-bind="field.props"
      @visible-change="handleVisibleChange"
    >
      <el-option
        v-for="option in resolvedOptions"
        :key="option.value"
        :label="option.label"
        :value="option.value"
        :disabled="option.disabled"
      />
    </el-select>

    <el-tree-select
      v-else-if="field.type === 'selectTree'"
      v-model="fieldValue"
      :data="resolvedOptions"
      :placeholder="placeholder"
      :clearable="field.clearable ?? true"
      :filterable="field.filterable ?? true"
      node-key="value"
      :props="treeProps"
      check-strictly
      v-bind="field.props"
      @visible-change="handleVisibleChange"
    />

    <el-date-picker
      v-else-if="field.type === 'daterange'"
      v-model="fieldValue"
      type="datetimerange"
      :range-separator="t('G2_LBL_RANGE_TO', '至')"
      :start-placeholder="t('G2_PH_TIME_START', '开始时间')"
      :end-placeholder="t('G2_PH_TIME_END', '结束时间')"
      format="YYYY-MM-DD HH:mm:ss"
      value-format="YYYY-MM-DD HH:mm:ss"
      :clearable="field.clearable ?? true"
      v-bind="field.props"
    />

    <!-- 单日选择（开始日期/支付日期等单值筛选） -->
    <el-date-picker
      v-else-if="field.type === 'date'"
      v-model="fieldValue"
      type="date"
      :placeholder="placeholder"
      value-format="YYYY-MM-DD"
      :clearable="field.clearable ?? true"
      v-bind="field.props"
    />

    <!-- 月份选择（如账期 2026-01） -->
    <el-date-picker
      v-else-if="field.type === 'month'"
      v-model="fieldValue"
      type="month"
      :placeholder="placeholder"
      value-format="YYYY-MM"
      format="YYYY-MM"
      :clearable="field.clearable ?? true"
      v-bind="field.props"
    />

    <el-input
      v-else
      v-model="fieldValue"
      :placeholder="placeholder"
      :clearable="field.clearable ?? true"
      v-bind="field.props"
    />
  </el-form-item>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useG2rainUi } from '../context'
import type { AdaptiveQueryFieldSchema, AdaptiveQueryOption } from './types'

const props = defineProps<{
  field: AdaptiveQueryFieldSchema
  model: Record<string, unknown>
  /** 外部持有的异步选项缓存（ListPage 用其为已选条件反查名称） */
  loadedOptions?: Record<string, AdaptiveQueryOption[]>
}>()
const emit = defineEmits<{
  (e: 'options-loaded', key: string, options: AdaptiveQueryOption[]): void
  (e: 'options-error', error: unknown): void
}>()

const ui = useG2rainUi()
const t = ui.translate

const loaded = ref(false)
const loading = ref(false)
const asyncOptions = ref<AdaptiveQueryOption[]>([])

const isSelect = computed(
  () =>
    props.field.type === 'select' ||
    (!props.field.type && !!(props.field.options || props.field.loadOptions)),
)
const resolvedOptions = computed(
  () =>
    props.field.options ??
    props.loadedOptions?.[props.field.key] ??
    asyncOptions.value,
)
const placeholder = computed(() => {
  if (props.field.placeholder) return props.field.placeholder
  return isSelect.value || props.field.type === 'selectTree'
    ? t('G2_QF_SELECT_PLACEHOLDER', '请选择{label}').replace('{label}', props.field.label)
    : t('G2_QF_INPUT_PLACEHOLDER', '请输入{label}').replace('{label}', props.field.label)
})
const treeProps = computed(() => ({
  label: 'label',
  value: 'value',
  children: 'children',
  ...((props.field.props?.treeProps as Record<string, unknown>) || {}),
}))
const fieldValue = computed({
  get: () => props.model[props.field.key],
  set: (value: unknown) => {
    props.model[props.field.key] = value
  },
})

const loadOptions = async () => {
  if (!props.field.loadOptions || loading.value || loaded.value) return
  loading.value = true
  try {
    const options = await props.field.loadOptions()
    asyncOptions.value = options
    loaded.value = true
    emit('options-loaded', props.field.key, options)
  } catch (error) {
    // 不抛出未捕获异常；保持 loaded=false，下次展开下拉可重试
    ElMessage.error(
      t('G2_QF_LOAD_OPTIONS_FAILED', '加载{label}选项失败').replace(
        '{label}',
        props.field.label,
      ),
    )
    emit('options-error', error)
  } finally {
    loading.value = false
  }
}

const handleVisibleChange = (visible: boolean) => {
  if (visible) loadOptions()
}

watch(
  () => props.field.options,
  () => {
    loaded.value = false
  },
)
</script>
