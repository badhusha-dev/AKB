<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import Chart from 'chart.js/auto'
const props = defineProps({ data: Object, title: String, type: { type: String, default: 'bar' } })
const canvas = ref(null)
let chart
function draw() {
  chart?.destroy()
  const donut = props.type === 'doughnut'
  chart = new Chart(canvas.value, {
    type: props.type,
    data: {
      labels: Object.keys(props.data),
      datasets: [
        {
          label: props.title,
          data: Object.values(props.data),
          borderRadius: 5,
          borderWidth: donut ? 1 : 0,
          backgroundColor: donut
            ? ['#ffbc11', '#5bd299', '#ff7860', '#64b4eb', '#bb96fb', '#06afa1', '#999999']
            : '#edab12',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { display: donut, position: 'bottom', labels: { color: '#929292', boxWidth: 10 } } },
      scales: donut
        ? {}
        : { y: { beginAtZero: true, grid: { color: '#8882' } }, x: { grid: { display: false } } },
    },
  })
}
onMounted(draw)
watch(() => props.data, draw, { deep: true })
onUnmounted(() => chart?.destroy())
</script>
<template>
  <article class="box">
    <h3>{{ title }}</h3>
    <div class="plot"><canvas ref="canvas" :aria-label="title" role="img"></canvas></div>
  </article>
</template>
