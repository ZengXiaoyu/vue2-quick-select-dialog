<template>
  <div style="padding: 40px; font-family: sans-serif;">
    <h2>QuickSelect 组件调试</h2>

    <h3>1. 多选：最多 5、至少 1、运营部不可选、按入职日期排序、确认前校验</h3>
    <quick-select
      v-model="selected"
      ref="qs"
      title="选择用户"
      button-text="选择用户"
      row-key="id"
      label-key="name"
      :multiple="true"
      :max-count="5"
      :min-count="1"
      :selectable="rowSelectable"
      :before-confirm="beforeConfirm"
      :default-search="{ dept: '研发' }"
      :table-data="tableData"
      :columns="columns"
      :search-fields="searchFields"
      :total="total"
      :loading="loading"
      :current-page.sync="page"
      :page-size.sync="pageSize"
      @query-change="loadData"
      @sort-change="s => console.log('sort-change', s)"
      @confirm="onConfirm"
      @over-limit="n => $message.warning('超过上限 ' + n)"
    />

    <h3 style="margin-top: 24px;">2. 通过 ref 命令式打开</h3>
    <el-button @click="$refs.qs.open()">ref.open()</el-button>

    <h3 style="margin-top: 24px;">3. 单选模式</h3>
    <quick-select
      v-model="selectedSingle"
      title="选择一个用户"
      button-text="单选用户"
      row-key="id"
      label-key="name"
      :multiple="false"
      :table-data="tableData"
      :columns="columns"
      :search-fields="searchFields"
      :total="total"
      :loading="loading"
      :current-page.sync="page"
      :page-size.sync="pageSize"
      @query-change="loadData"
    />

    <h3 style="margin-top: 24px;">4. 无搜索条件（搜索栏整体隐藏，表格顶到弹窗上沿）</h3>
    <quick-select
      v-model="selectedNoSearch"
      title="选择用户（无搜索）"
      button-text="无搜索选择"
      row-key="id"
      label-key="name"
      :multiple="true"
      :table-data="tableData"
      :columns="columns"
      :search-fields="[]"
      :total="total"
      :loading="loading"
      :current-page.sync="page"
      :page-size.sync="pageSize"
      @query-change="loadData"
    />

    <h3 style="margin-top: 24px;">5. 预览模式（只读，不分页）</h3>
    <quick-select
      v-model="selected"
      title="查看已选用户"
      button-text="预览已选"
      row-key="id"
      label-key="name"
      :preview="true"
      :show-pagination="false"
      :table-data="tableData"
      :columns="columns"
      :search-fields="searchFields"
      :total="total"
      :loading="loading"
      :current-page.sync="page"
      :page-size.sync="pageSize"
      @query-change="loadData"
    />

    <div style="margin-top: 24px;">
      <strong>多选当前已选：</strong>
      <pre>{{ JSON.stringify(selected, null, 2) }}</pre>
      <strong>单选当前已选：</strong>
      <pre>{{ JSON.stringify(selectedSingle, null, 2) }}</pre>
    </div>
  </div>
</template>

<script>
import QuickSelect from '../src/index.js'

// 模拟全量后端数据
const pad = n => String(n).padStart(2, '0')
const ALL = Array.from({ length: 87 }, (_, i) => ({
  id: i + 1,
  name: `用户 ${i + 1}`,
  dept: ['研发', '产品', '设计', '运营'][i % 4],
  email: `user${i + 1}@example.com`,
  // 入职日期：2024-01-01 起每人 +1 天
  joinDate: `2024-${pad(Math.floor(i / 28) + 1)}-${pad((i % 28) + 1)}`
}))

export default {
  components: { QuickSelect },
  data() {
    return {
      selected: [{ id: 3, name: '用户 3', dept: '设计', email: 'user3@example.com' }],
      selectedSingle: [],
      selectedNoSearch: [],
      tableData: [],
      total: 0,
      loading: false,
      page: 1,
      pageSize: 10,
      // 列较宽以触发横向滚动，验证选择列/序号列固定；email 配 fixed:'right'
      columns: [
        { prop: 'name', label: '姓名', width: 160 },
        { prop: 'dept', label: '部门', width: 140 },
        { prop: 'joinDate', label: '入职日期', width: 160, sortable: 'custom' },
        { prop: 'email', label: '邮箱', width: 240, fixed: 'right' }
      ],
      // 5 个搜索条件：内联展示前 2 个，其余进入“更多”弹层
      searchFields: [
        { prop: 'name', label: '姓名', type: 'input', placeholder: '按姓名搜索' },
        {
          prop: 'dept',
          label: '部门',
          type: 'select',
          // 透传 attrs：开启可搜索（filterable）
          attrs: { filterable: true },
          options: [
            { label: '研发', value: '研发' },
            { label: '产品', value: '产品' },
            { label: '设计', value: '设计' },
            { label: '运营', value: '运营' }
          ]
        },
        { prop: 'email', label: '邮箱', type: 'input' },
        {
          prop: 'joinDate',
          label: '入职日期',
          type: 'date',
          // 透传 attrs：禁用今天之后的日期 + 快捷选项
          attrs: {
            pickerOptions: {
              disabledDate: time => time.getTime() > Date.now()
            }
          }
        },
        { prop: 'joinRange', label: '入职区间', type: 'daterange' }
      ]
    }
  },
  methods: {
    // 父组件负责异步加载：根据 query 过滤 + 分页后回传
    loadData(query) {
      this.loading = true
      const { page, pageSize, searchValues } = query
      setTimeout(() => {
        let list = ALL
        if (searchValues.name) {
          list = list.filter(r => r.name.includes(searchValues.name))
        }
        if (searchValues.dept) {
          list = list.filter(r => r.dept === searchValues.dept)
        }
        if (searchValues.email) {
          list = list.filter(r => r.email.includes(searchValues.email))
        }
        if (searchValues.joinDate) {
          list = list.filter(r => r.joinDate === searchValues.joinDate)
        }
        if (searchValues.joinRange && searchValues.joinRange.length === 2) {
          const [start, end] = searchValues.joinRange
          list = list.filter(r => r.joinDate >= start && r.joinDate <= end)
        }
        // 服务端排序：根据 query.sort 排序
        if (query.sort && query.sort.prop && query.sort.order) {
          const { prop, order } = query.sort
          const dir = order === 'ascending' ? 1 : -1
          list = list.slice().sort((a, b) => (a[prop] > b[prop] ? dir : a[prop] < b[prop] ? -dir : 0))
        }
        this.total = list.length
        const start = (page - 1) * pageSize
        this.tableData = list.slice(start, start + pageSize)
        this.loading = false
      }, 300)
    },
    // 运营部的行不可选
    rowSelectable(row) {
      return row.dept !== '运营'
    },
    // 确认前校验示例：返回 false 阻止确认
    beforeConfirm(rows) {
      if (rows.length > 3) {
        return this.$confirm(`已选 ${rows.length} 条，确定提交？`, '提示')
          .then(() => true)
          .catch(() => false)
      }
      return true
    },
    onConfirm(rows) {
      this.$message.success(`确认了 ${rows.length} 条数据`)
    }
  }
}
</script>
