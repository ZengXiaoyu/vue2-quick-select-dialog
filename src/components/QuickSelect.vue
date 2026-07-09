<template>
  <span class="qs-quick-select">
    <!-- 触发区：默认按钮 + “已选：n”，整体可通过 trigger 插槽完全自定义 -->
    <slot name="trigger" :open="open" :count="selectedCount">
      <el-button v-if="showTrigger" :type="buttonType" :size="size" :disabled="disabled" @click="open">
        {{ buttonText }}
      </el-button>
      <span v-if="showCount" class="qs-count">{{ displayCountText }}</span>
    </slot>

    <el-dialog
      :title="title"
      :visible.sync="dialogVisible"
      :width="dialogWidth"
      :append-to-body="appendToBody"
      :close-on-click-modal="false"
      :destroy-on-close="true"
      custom-class="qs-dialog"
      @open="handleDialogOpen"
      @closed="handleDialogClosed"
    >
      <div class="qs-body">
        <!-- 搜索栏：横跨整行，置于表格与已选列表上方；无搜索条件时整体隐藏 -->
        <div v-if="searchFields && searchFields.length" class="qs-search">
          <el-form :inline="true" size="small" @submit.native.prevent>
              <el-form-item
                v-for="field in inlineFields"
                :key="field.prop"
                :label="field.label"
                class="qs-search-item"
              >
                <search-field
                  v-model="searchValues[field.prop]"
                  :field="field"
                  @search="handleSearch"
                />
              </el-form-item>
              <el-form-item v-if="searchFields && searchFields.length">
                <el-button type="primary" size="small" @click="handleSearch">搜索</el-button>
                <el-button size="small" @click="handleReset">重置</el-button>
                <el-popover
                  v-if="hasMore"
                  v-model="morePopoverVisible"
                  placement="bottom-end"
                  trigger="click"
                  :width="morePopoverWidth"
                >
                  <div class="qs-more-panel">
                    <el-form label-width="80px" size="small" @submit.native.prevent>
                      <el-form-item
                        v-for="field in moreFields"
                        :key="field.prop"
                        :label="field.label"
                      >
                        <search-field
                          v-model="searchValues[field.prop]"
                          :field="field"
                          @search="handleMoreSearch"
                        />
                      </el-form-item>
                    </el-form>
                    <div class="qs-more-footer">
                      <el-button size="small" @click="handleMoreReset">重置</el-button>
                      <el-button type="primary" size="small" @click="handleMoreSearch">搜索</el-button>
                    </div>
                  </div>
                  <el-button slot="reference" size="small" style="margin-left: 10px;">
                    更多<i class="el-icon-arrow-down el-icon--right" />
                  </el-button>
                </el-popover>
              </el-form-item>
          </el-form>
        </div>

        <!-- 主体：左表格 + 右已选列表，两者顶部对齐、等高 -->
        <div class="qs-main">
          <div class="qs-left">
          <el-table
            ref="table"
            v-loading="loading"
            :data="tableData"
            :row-key="rowKey"
            :height="tableHeight"
            border
            size="small"
            class="qs-table"
            @row-click="handleRowClick"
            @sort-change="handleSortChange"
          >
            <el-table-column :width="50" align="center" fixed="left">
              <template slot="header">
                <el-checkbox
                  v-if="multiple"
                  :value="isPageAllSelected"
                  :indeterminate="isPageIndeterminate"
                  :disabled="preview || !hasSelectableRows"
                  @change="toggleSelectPage"
                />
              </template>
              <template slot-scope="{ row, $index }">
                <el-checkbox
                  v-if="multiple"
                  :value="isSelected(row)"
                  :disabled="preview || !isRowSelectable(row, $index)"
                  @change="() => toggleRow(row)"
                  @click.native.stop
                />
                <el-radio
                  v-else
                  :value="selectedKeySingle"
                  :label="row[rowKey]"
                  :disabled="preview || !isRowSelectable(row, $index)"
                  @click.native.stop.prevent="toggleSingle(row)"
                >
                  <span></span>
                </el-radio>
              </template>
            </el-table-column>

            <el-table-column
              v-if="showIndex"
              type="index"
              :index="indexMethod"
              :label="indexLabel"
              width="60"
              align="center"
              fixed="left"
            />

            <el-table-column
              v-for="col in columns"
              :key="col.prop"
              :prop="col.prop"
              :label="col.label"
              :width="col.width"
              :min-width="col.minWidth"
              :align="col.align || 'left'"
              :sortable="col.sortable || false"
              :fixed="col.fixed"
              :show-overflow-tooltip="col.showOverflowTooltip !== false"
            >
              <template slot-scope="scope">
                <slot v-if="col.slot" :name="col.slot" v-bind="scope" />
                <span v-else>{{ formatCell(scope.row, col) }}</span>
              </template>
            </el-table-column>

            <template slot="empty">
              <slot name="empty">暂无数据</slot>
            </template>
          </el-table>

          <div v-if="showPagination" class="qs-pagination">
            <el-pagination
              small
              background
              :current-page="innerPage"
              :page-size="innerPageSize"
              :page-sizes="pageSizes"
              :total="total"
              :layout="paginationLayout"
              @current-change="handlePageChange"
              @size-change="handleSizeChange"
            />
          </div>
        </div>

        <!-- 右侧：已选列表 -->
        <div class="qs-right" :style="rightStyle">
          <div class="qs-right-header">
            <span>已选 ({{ selectedCount }}<template v-if="multiple && maxCount"> / {{ maxCount }}</template>)</span>
            <el-button
              v-if="!preview"
              type="text"
              size="small"
              :disabled="!selectedCount"
              @click="clearAll"
            >清空</el-button>
          </div>
          <div class="qs-right-list">
            <transition-group name="qs-fade" tag="div">
              <div
                v-for="item in draftSelected"
                :key="item[rowKey]"
                class="qs-selected-item"
              >
                <slot name="selected" :item="item">
                  <span class="qs-selected-label">{{ getLabel(item) }}</span>
                </slot>
                <i v-if="!preview" class="el-icon-close qs-remove" @click="removeItem(item)" />
              </div>
            </transition-group>
            <div v-if="!selectedCount" class="qs-empty">暂无已选数据</div>
          </div>
        </div>
        </div>
      </div>

      <template slot="footer">
        <el-button v-if="preview" size="small" type="primary" @click="close">{{ closeText }}</el-button>
        <template v-else>
          <el-button size="small" :disabled="confirming" @click="handleCancel">{{ cancelText }}</el-button>
          <el-button size="small" type="primary" :loading="confirming" @click="handleConfirm">{{ confirmText }}</el-button>
        </template>
      </template>
    </el-dialog>
  </span>
</template>

<script>
import SearchField from './SearchField.vue'

export default {
  name: 'QuickSelect',
  components: { SearchField },
  model: {
    prop: 'value',
    event: 'change'
  },
  props: {
    // 已选数据（完整对象数组），支持 v-model
    value: {
      type: Array,
      default: () => []
    },
    // 当前页表格数据（由父组件异步加载后传入）
    tableData: {
      type: Array,
      default: () => []
    },
    // 列配置：[{ prop, label, width, minWidth, align, slot, showOverflowTooltip }]
    columns: {
      type: Array,
      default: () => []
    },
    // 搜索字段配置：
    // [{ prop, label, placeholder, type: 'input'|'select'|'date'|'daterange'|'datetime'|'datetimerange',
    //    options, valueFormat, format }]
    searchFields: {
      type: Array,
      default: () => []
    },
    // 内联区默认展示的搜索条件数量，超出部分收进“更多”弹层
    inlineSearchCount: {
      type: Number,
      default: 2
    },
    // “更多”弹层宽度
    morePopoverWidth: {
      type: [String, Number],
      default: 300
    },
    // 初始搜索条件，形如 { name: '张三', status: 1 }
    defaultSearch: {
      type: Object,
      default: () => ({})
    },
    // 行是否可选：(row, index) => boolean，返回 false 则该行禁用且不可勾选
    selectable: {
      type: Function,
      default: null
    },
    // 行唯一标识字段
    rowKey: {
      type: String,
      default: 'id'
    },
    // 多选 / 单选
    multiple: {
      type: Boolean,
      default: true
    },
    // 是否显示分页器
    showPagination: {
      type: Boolean,
      default: true
    },
    // 是否显示序号列（默认显示，按页码与每页条数自动累加）
    showIndex: {
      type: Boolean,
      default: true
    },
    indexLabel: {
      type: String,
      default: '序号'
    },
    // 预览模式：仅查看，不能勾选/删除，底部仅显示关闭按钮
    preview: {
      type: Boolean,
      default: false
    },
    // 最大可选数量（仅多选生效，0 表示不限制）
    maxCount: {
      type: Number,
      default: 0
    },
    // 最小可选数量，确认时校验（0 表示不限制）
    minCount: {
      type: Number,
      default: 0
    },
    // 确认前的校验钩子：(selectedRows) => boolean | Promise<boolean>，返回 false 阻止确认
    beforeConfirm: {
      type: Function,
      default: null
    },
    // 右侧已选列表展示用的字段名（未配置 selected 插槽时使用）
    labelKey: {
      type: String,
      default: ''
    },
    // 单元格空值（null/undefined/空字符串）的占位文案
    emptyText: {
      type: String,
      default: '-'
    },
    // 分页：总条数 / 当前页 / 每页条数（current/pageSize 支持 .sync）
    total: {
      type: Number,
      default: 0
    },
    currentPage: {
      type: Number,
      default: 1
    },
    pageSize: {
      type: Number,
      default: 10
    },
    pageSizes: {
      type: Array,
      default: () => [10, 20, 50, 100]
    },
    paginationLayout: {
      type: String,
      default: 'total, sizes, prev, pager, next, jumper'
    },
    // 加载态
    loading: {
      type: Boolean,
      default: false
    },
    // 文案 / 外观
    title: {
      type: String,
      default: '请选择数据'
    },
    buttonText: {
      type: String,
      default: '选择数据'
    },
    buttonType: {
      type: String,
      default: 'primary'
    },
    size: {
      type: String,
      default: 'small'
    },
    // 是否显示默认触发按钮（隐藏后通常配合 ref.open() 使用）
    showTrigger: {
      type: Boolean,
      default: true
    },
    showCount: {
      type: Boolean,
      default: true
    },
    countText: {
      type: String,
      default: ''
    },
    confirmText: {
      type: String,
      default: '确认'
    },
    cancelText: {
      type: String,
      default: '取消'
    },
    closeText: {
      type: String,
      default: '关闭'
    },
    dialogWidth: {
      type: String,
      default: '1100px'
    },
    // 右侧已选列表宽度（左侧表格区自适应剩余空间）
    rightWidth: {
      type: [String, Number],
      default: '250px'
    },
    tableHeight: {
      type: [String, Number],
      default: 420
    },
    appendToBody: {
      type: Boolean,
      default: true
    },
    disabled: {
      type: Boolean,
      default: false
    },
    // 打开弹窗时是否自动触发一次 query-change，让父组件加载首屏数据
    queryOnOpen: {
      type: Boolean,
      default: true
    },
    // 打开弹窗时是否将分页重置到第一页
    resetPageOnOpen: {
      type: Boolean,
      default: false
    },
    // 打开弹窗时是否重置搜索条件（回到 defaultSearch）与排序，避免残留上次状态
    resetSearchOnOpen: {
      type: Boolean,
      default: true
    }
  },
  data() {
    return {
      dialogVisible: false,
      morePopoverVisible: false,
      // 草稿态：弹窗内的临时选中，确认才提交，取消则丢弃
      draftSelected: [],
      confirming: false,
      // 预初始化所有字段 key，规避 Vue2 给对象新增 key 不响应的问题
      searchValues: this.buildSearchValues(),
      // 当前排序状态 { prop, order }，order 为 'ascending' | 'descending' | null
      sortState: { prop: '', order: '' },
      innerPage: this.currentPage,
      innerPageSize: this.pageSize
    }
  },
  computed: {
    selectedCount() {
      return this.draftSelected.length
    },
    displayCountText() {
      return this.countText && this.countText.length
        ? this.countText
        : `已选：${this.value.length}`
    },
    // 单选模式下当前选中的 key（用于 el-radio 的 value 绑定）
    selectedKeySingle() {
      return this.draftSelected.length ? this.draftSelected[0][this.rowKey] : undefined
    },
    selectedKeySet() {
      const set = new Set()
      this.draftSelected.forEach(item => set.add(item[this.rowKey]))
      return set
    },
    // 当前页内可选的行（受 selectable 约束）
    selectableRows() {
      if (typeof this.selectable !== 'function') return this.tableData
      return this.tableData.filter((row, i) => this.selectable(row, i))
    },
    hasSelectableRows() {
      return this.selectableRows.length > 0
    },
    isPageAllSelected() {
      if (!this.selectableRows.length) return false
      return this.selectableRows.every(row => this.selectedKeySet.has(row[this.rowKey]))
    },
    isPageIndeterminate() {
      const selectedOnPage = this.selectableRows.filter(row =>
        this.selectedKeySet.has(row[this.rowKey])
      ).length
      return selectedOnPage > 0 && selectedOnPage < this.selectableRows.length
    },
    reachedMax() {
      return this.multiple && this.maxCount > 0 && this.draftSelected.length >= this.maxCount
    },
    rightStyle() {
      const w = typeof this.rightWidth === 'number' ? `${this.rightWidth}px` : this.rightWidth
      return { width: w }
    },
    inlineFields() {
      return this.searchFields.slice(0, this.inlineSearchCount)
    },
    moreFields() {
      return this.searchFields.slice(this.inlineSearchCount)
    },
    hasMore() {
      return this.moreFields.length > 0
    }
  },
  watch: {
    currentPage(val) {
      this.innerPage = val
    },
    pageSize(val) {
      this.innerPageSize = val
    },
    tableData: {
      immediate: true,
      handler(rows) {
        if (this._rowKeyWarned || !Array.isArray(rows) || !rows.length) return
        const first = rows[0]
        if (first && first[this.rowKey] == null) {
          this._rowKeyWarned = true
          // eslint-disable-next-line no-console
          console.warn(
            `[QuickSelect] 数据行缺少 rowKey "${this.rowKey}" 字段，选中、去重与渲染将无法正常工作。` +
              `请通过 rowKey 指定数据的唯一标识字段。`
          )
        }
      }
    }
  },
  created() {
    // 标记本次关闭是否由“确认”触发（非响应式即可）
    this._confirmed = false
  },
  methods: {
    // 构建一个包含所有搜索字段 key 的对象（范围类型给 null，其余给 ''），再合并 defaultSearch
    buildSearchValues() {
      const result = {}
      ;(this.searchFields || []).forEach(f => {
        const isRange = f.type === 'daterange' || f.type === 'datetimerange'
        const isMultiSelect = f.type === 'select' && f.attrs && f.attrs.multiple
        result[f.prop] = isRange ? null : isMultiSelect ? [] : ''
      })
      return Object.assign(result, this.defaultSearch)
    },
    // 序号列：根据当前页与每页条数累加
    indexMethod(index) {
      return (this.innerPage - 1) * this.innerPageSize + index + 1
    },

    /* ---------------- 公共 API（ref 调用） ---------------- */
    open() {
      if (this.disabled) return
      this.dialogVisible = true
    },
    close() {
      this.dialogVisible = false
    },

    /* ---------------- 选中判断 ---------------- */
    isSelected(row) {
      return this.selectedKeySet.has(row[this.rowKey])
    },
    isRowSelectable(row, index) {
      if (typeof this.selectable !== 'function') return true
      const i = index == null ? this.tableData.indexOf(row) : index
      return !!this.selectable(row, i)
    },
    formatCell(row, col) {
      let val
      if (typeof col.formatter === 'function') {
        val = col.formatter(row, col)
      } else {
        val = row[col.prop]
      }
      // 空值（null / undefined / 空字符串）统一显示占位符
      return val == null || val === '' ? this.emptyText : val
    },
    getLabel(item) {
      if (this.labelKey && item[this.labelKey] != null) return item[this.labelKey]
      // 未指定 labelKey 时，回退到第一列的 prop
      const firstCol = this.columns[0]
      if (firstCol && item[firstCol.prop] != null) return item[firstCol.prop]
      return item[this.rowKey]
    },

    /* ---------------- 选中操作 ---------------- */
    toggleRow(row) {
      if (this.preview) return
      if (this.isSelected(row)) {
        this.removeByKey(row[this.rowKey])
      } else {
        if (this.reachedMax) {
          this.$emit('over-limit', this.maxCount)
          if (this.$message) {
            this.$message.warning(`最多可选 ${this.maxCount} 条`)
          }
          return
        }
        this.draftSelected = this.draftSelected.concat(this.cloneRow(row))
      }
    },
    // 单选：点击已选项则取消，否则选中（仅保留一条）
    toggleSingle(row) {
      if (this.preview) return
      if (this.isSelected(row)) {
        this.draftSelected = []
      } else {
        this.draftSelected = [this.cloneRow(row)]
      }
    },
    handleRowClick(row) {
      if (this.preview) return
      if (!this.isRowSelectable(row)) return
      // 点击整行也可切换选中（单选 toggle，多选 toggle）
      if (this.multiple) {
        this.toggleRow(row)
      } else {
        this.toggleSingle(row)
      }
    },
    toggleSelectPage(checked) {
      if (this.preview) return
      if (checked) {
        const toAdd = []
        for (const row of this.selectableRows) {
          if (this.selectedKeySet.has(row[this.rowKey])) continue
          if (this.maxCount > 0 && this.draftSelected.length + toAdd.length >= this.maxCount) {
            this.$emit('over-limit', this.maxCount)
            if (this.$message) this.$message.warning(`最多可选 ${this.maxCount} 条`)
            break
          }
          toAdd.push(this.cloneRow(row))
        }
        if (toAdd.length) this.draftSelected = this.draftSelected.concat(toAdd)
      } else {
        const pageKeys = new Set(this.selectableRows.map(r => r[this.rowKey]))
        this.draftSelected = this.draftSelected.filter(item => !pageKeys.has(item[this.rowKey]))
      }
    },
    removeItem(item) {
      this.removeByKey(item[this.rowKey])
    },
    removeByKey(key) {
      this.draftSelected = this.draftSelected.filter(item => item[this.rowKey] !== key)
    },
    clearAll() {
      this.draftSelected = []
    },
    cloneRow(row) {
      // 浅拷贝，避免直接持有父组件 tableData 的引用
      return Object.assign({}, row)
    },

    /* ---------------- 搜索 / 分页 ---------------- */
    buildQuery(overrides = {}) {
      return Object.assign(
        {
          page: this.innerPage,
          pageSize: this.innerPageSize,
          searchValues: Object.assign({}, this.searchValues),
          sort: { prop: this.sortState.prop, order: this.sortState.order }
        },
        overrides
      )
    },
    handleSearch() {
      this.innerPage = 1
      this.$emit('update:currentPage', this.innerPage)
      this.$emit('query-change', this.buildQuery())
    },
    handleReset() {
      this.searchValues = this.buildSearchValues()
      this.innerPage = 1
      this.$emit('update:currentPage', this.innerPage)
      this.$emit('query-change', this.buildQuery())
    },
    handleSortChange({ prop, order }) {
      this.sortState = { prop: order ? prop : '', order: order || '' }
      this.innerPage = 1
      this.$emit('update:currentPage', this.innerPage)
      this.$emit('sort-change', { prop: this.sortState.prop, order: this.sortState.order })
      this.$emit('query-change', this.buildQuery())
    },
    handleMoreSearch() {
      this.morePopoverVisible = false
      this.handleSearch()
    },
    handleMoreReset() {
      this.morePopoverVisible = false
      this.handleReset()
    },
    handlePageChange(page) {
      this.innerPage = page
      this.$emit('update:currentPage', page)
      this.$emit('query-change', this.buildQuery())
    },
    handleSizeChange(size) {
      this.innerPageSize = size
      this.innerPage = 1
      this.$emit('update:pageSize', size)
      this.$emit('update:currentPage', 1)
      this.$emit('query-change', this.buildQuery())
    },

    /* ---------------- 弹窗生命周期 ---------------- */
    handleDialogOpen() {
      // 用传入的已选数据初始化草稿态（深拷贝一层，避免污染父组件数据）
      this.draftSelected = this.value.map(item => Object.assign({}, item))
      // 重置搜索条件与排序，避免残留上次状态导致与父组件数据不一致
      if (this.resetSearchOnOpen) {
        this.searchValues = this.buildSearchValues()
        this.sortState = { prop: '', order: '' }
        if (this.$refs.table && this.$refs.table.clearSort) {
          this.$refs.table.clearSort()
        }
      }
      if (this.resetSearchOnOpen || this.resetPageOnOpen) {
        this.innerPage = 1
        this.$emit('update:currentPage', 1)
      }
      this.$emit('open')
      if (this.queryOnOpen) {
        this.$emit('query-change', this.buildQuery())
      }
    },
    handleDialogClosed() {
      this.$emit('close')
      // 非确认方式关闭（取消 / ESC / 关闭按钮）统一派发 cancel（预览模式除外）
      if (!this._confirmed && !this.preview) {
        this.$emit('cancel')
      }
      this._confirmed = false
    },
    handleCancel() {
      // 仅关闭，cancel 由 handleDialogClosed 统一派发，避免重复
      this.dialogVisible = false
    },
    async handleConfirm() {
      if (this.confirming) return
      const result = this.draftSelected.map(item => Object.assign({}, item))

      // 最小数量校验
      if (this.minCount > 0 && result.length < this.minCount) {
        if (this.$message) this.$message.warning(`至少需选择 ${this.minCount} 条`)
        this.$emit('min-limit', this.minCount)
        return
      }

      // 确认前置钩子，返回 false（或 reject）则阻止确认
      if (typeof this.beforeConfirm === 'function') {
        this.confirming = true
        try {
          const pass = await this.beforeConfirm(result)
          if (pass === false) return
        } catch (e) {
          return
        } finally {
          this.confirming = false
        }
      }

      this._confirmed = true
      this.$emit('change', result) // v-model 更新
      this.$emit('confirm', result)
      this.dialogVisible = false
    }
  }
}
</script>

<style lang="scss" scoped>
.qs-quick-select {
  display: inline-flex;
  align-items: center;

  .qs-count {
    margin-left: 8px;
    color: #606266;
    font-size: 13px;
  }
}

.qs-body {
  display: flex;
  flex-direction: column;

  .qs-search {
    margin-bottom: 4px;
  }

  // 主体行：左右两列顶部对齐并等高
  .qs-main {
    display: flex;
    gap: 12px;
    align-items: stretch;
  }

  .qs-left {
    flex: 1;
    min-width: 0;
  }

  .qs-right {
    flex-shrink: 0;
    border: 1px solid #ebeef5;
    border-radius: 4px;
    display: flex;
    flex-direction: column;

    .qs-right-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      border-bottom: 1px solid #ebeef5;
      font-size: 13px;
      color: #303133;
    }

    .qs-right-list {
      flex: 1;
      // 高度由右栏 stretch 撑满（与左侧表格区等高），超出滚动
      height: 0;
      overflow-y: auto;
      padding: 8px;

      .qs-selected-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 6px 8px;
        margin-bottom: 6px;
        background: #f5f7fa;
        border-radius: 4px;
        font-size: 13px;

        .qs-selected-label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          margin-right: 8px;
        }

        .qs-remove {
          cursor: pointer;
          color: #909399;

          &:hover {
            color: #f56c6c;
          }
        }
      }

      .qs-empty {
        text-align: center;
        color: #c0c4cc;
        font-size: 13px;
        padding-top: 24px;
      }
    }
  }
}

.qs-pagination {
  margin-top: 12px;
  text-align: right;
}

.qs-more-panel {
  .el-form-item {
    margin-bottom: 12px;
  }

  .qs-more-footer {
    text-align: right;
    padding-top: 4px;
    border-top: 1px solid #ebeef5;
    margin-top: 4px;
  }
}

.qs-fade-enter-active,
.qs-fade-leave-active {
  transition: all 0.2s ease;
}
.qs-fade-enter,
.qs-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
