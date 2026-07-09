<template>
  <component
    :is="tag"
    v-bind="mergedProps"
    :value="value"
    style="width: 100%;"
    @input="onInput"
    @change="onChange"
    @clear="onClear"
    @keyup.enter.native="onEnter"
  >
    <!-- select 选项 -->
    <template v-if="field.type === 'select'">
      <el-option
        v-for="opt in (field.options || [])"
        :key="opt.value"
        :label="opt.label"
        :value="opt.value"
      />
    </template>
  </component>
</template>

<script>
export default {
  name: 'QsSearchField',
  props: {
    field: {
      type: Object,
      required: true
    },
    // v-model 绑定到 searchValues[field.prop]
    value: {
      default: undefined
    }
  },
  computed: {
    tag() {
      switch (this.field.type) {
        case 'select':
          return 'el-select'
        case 'date':
        case 'daterange':
        case 'datetime':
        case 'datetimerange':
          return 'el-date-picker'
        default:
          return 'el-input'
      }
    },
    controlProps() {
      const f = this.field
      const type = f.type || 'input'

      if (type === 'select') {
        return { placeholder: f.placeholder || '请选择' }
      }

      if (['date', 'daterange', 'datetime', 'datetimerange'].includes(type)) {
        const isRange = type === 'daterange' || type === 'datetimerange'
        const defaultFmt =
          type === 'datetime' || type === 'datetimerange'
            ? 'yyyy-MM-dd HH:mm:ss'
            : 'yyyy-MM-dd'
        const valueFormat = f.valueFormat || defaultFmt
        return Object.assign(
          {
            type,
            // 默认回传值类型为字符串（YYYY-MM-DD），而非 Date 对象
            valueFormat,
            format: f.format || valueFormat,
            placeholder: f.placeholder || '请选择日期'
          },
          isRange
            ? {
                rangeSeparator: f.rangeSeparator || '至',
                startPlaceholder: f.startPlaceholder || '开始日期',
                endPlaceholder: f.endPlaceholder || '结束日期'
              }
            : {}
        )
      }

      // input
      return {
        placeholder: f.placeholder || `请输入${f.label || ''}`
      }
    },
    // 合并默认属性、类型相关属性、以及用户透传的 field.attrs（用户优先级最高）
    // 可用 attrs 透传 el-select 的 filterable/multiple/remote、el-date-picker 的 picker-options 等
    mergedProps() {
      return Object.assign(
        { size: 'small', clearable: true },
        this.controlProps,
        this.field.attrs || {}
      )
    }
  },
  methods: {
    onInput(val) {
      this.$emit('input', val)
    },
    onChange(val) {
      // el-date-picker / el-select 通过 change 回传值
      if (this.field.type && this.field.type !== 'input') {
        this.$emit('input', val)
      }
      this.$emit('change', val)
    },
    onClear() {
      this.$emit('input', this.emptyValue())
      this.$emit('clear')
    },
    // 不同类型的“空值”：范围类 null、多选 select 数组、其余空字符串
    emptyValue() {
      const t = this.field.type
      if (t === 'daterange' || t === 'datetimerange') return null
      if (t === 'select' && this.field.attrs && this.field.attrs.multiple) return []
      return ''
    },
    onEnter() {
      this.$emit('search')
    }
  }
}
</script>
