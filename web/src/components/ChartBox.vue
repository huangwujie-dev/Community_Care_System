<template>
  <div ref="elRef" class="chart-box" :style="{ height: boxHeight }"></div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

// 按需注册，避免把整个 echarts 打进包里
echarts.use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
  CanvasRenderer
])

const props = defineProps({
  option: { type: Object, required: true },
  height: { type: [Number, String], default: 280 }
})

const boxHeight = computed(() => (typeof props.height === 'number' ? `${props.height}px` : props.height))

const elRef = ref(null)
let chart = null
let observer = null

function render() {
  if (!chart) return
  chart.setOption(props.option, true)
}

onMounted(() => {
  chart = echarts.init(elRef.value, null, { renderer: 'canvas' })
  render()
  // 侧边栏收起 / 窗口缩放 / 卡片重排时自适应
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      if (chart) chart.resize()
    })
    observer.observe(elRef.value)
  }
})

watch(() => props.option, render, { deep: true })

onBeforeUnmount(() => {
  if (observer) observer.disconnect()
  if (chart) {
    chart.dispose()
    chart = null
  }
})
</script>

<style scoped>
.chart-box {
  width: 100%;
}
</style>
