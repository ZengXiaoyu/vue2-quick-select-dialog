import QuickSelect from './components/QuickSelect.vue'

QuickSelect.install = function (Vue) {
  Vue.component(QuickSelect.name, QuickSelect)
}

// 支持 Vue.use(QuickSelect) 全局注册，也支持按需 import QuickSelect from '...'
// 同时把组件挂为自身属性，方便 const { QuickSelect } = require(...) / 解构使用
QuickSelect.QuickSelect = QuickSelect

export default QuickSelect
