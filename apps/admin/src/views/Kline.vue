<template>
  <div class="page">
    <div class="page-toolbar">
      <el-input
        v-model="symbol"
        placeholder="股票代码, 如 002812"
        style="width: 180px"
        @keyup.enter="load"
      />
      <el-select v-model="adjust" style="width: 120px" @change="load">
        <el-option label="前复权" value="qfq" />
        <el-option label="后复权" value="hfq" />
        <el-option label="不复权" value="none" />
      </el-select>
      <el-button type="primary" @click="load">加载</el-button>
      <el-button :loading="fetching" @click="fetchData">抓取行情入库</el-button>
      <div class="spacer"></div>
      <el-select
        v-model="symbol"
        placeholder="已入库股票"
        clearable
        filterable
        style="width: 200px"
        @change="load"
      >
        <el-option
          v-for="s in symbols"
          :key="s.symbol"
          :label="`${s.symbol} (${s.count}条)`"
          :value="s.symbol"
        />
      </el-select>
    </div>

    <el-card shadow="never">
      <div ref="chartRef" style="width: 100%; height: 520px"></div>
      <el-empty v-if="loaded && barCount === 0" description="暂无数据, 请先抓取行情" />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from "vue";
import { ElMessage } from "element-plus";
import { dispose, init, type Chart } from "klinecharts";
import { marketApi } from "../api/index.js";

const symbol = ref("002812");
const adjust = ref("qfq");
const chartRef = ref<HTMLElement>();
const symbols = ref<Array<{ symbol: string; count: number }>>([]);
const fetching = ref(false);
const loaded = ref(false);
const barCount = ref(0);
let chart: Chart | null = null;

async function loadSymbols() {
  symbols.value = await marketApi.symbols();
}

async function load() {
  if (!symbol.value) return;
  const [bars, markers] = await Promise.all([
    marketApi.daily(symbol.value, { adjust: adjust.value }),
    marketApi.markers(symbol.value),
  ]);
  loaded.value = true;
  barCount.value = bars.length;
  if (!chart) return;

  chart.applyNewData(
    bars.map((b) => ({
      timestamp: new Date(b.tradeDate).getTime(),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    })),
  );

  // 叠加买卖点
  chart.removeOverlay();
  for (const m of markers) {
    chart.createOverlay({
      name: "simpleAnnotation",
      extendData: m.direction === "buy" ? "B" : "S",
      points: [
        {
          timestamp: new Date(m.tradeDate).getTime(),
          value: m.price,
        },
      ],
      styles: {
        text: {
          color: "#fff",
          backgroundColor: m.direction === "buy" ? "#f56c6c" : "#2ba471",
        },
      },
    });
  }
}

async function fetchData() {
  if (!symbol.value) {
    ElMessage.warning("请输入股票代码");
    return;
  }
  fetching.value = true;
  try {
    const res = await marketApi.fetch({
      symbol: symbol.value,
      adjust: adjust.value,
    });
    ElMessage.success(`已入库 ${res.count} 条`);
    await loadSymbols();
    await load();
  } finally {
    fetching.value = false;
  }
}

onMounted(async () => {
  chart = init(chartRef.value!);
  await loadSymbols();
  await load();
});

onBeforeUnmount(() => {
  if (chartRef.value) dispose(chartRef.value);
});
</script>
