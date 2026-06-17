<template>
  <div class="page">
    <el-row :gutter="12">
      <el-col v-for="card in cards" :key="card.label" :span="6" style="margin-bottom: 12px">
        <el-card class="stat-card" shadow="hover">
          <div class="label">{{ card.label }}</div>
          <div class="value" :class="card.cls">{{ card.value }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="12">
      <el-col :span="12" style="margin-bottom: 12px">
        <el-card shadow="never">
          <template #header>月度收益</template>
          <div ref="monthlyRef" class="chart"></div>
        </el-card>
      </el-col>
      <el-col :span="12" style="margin-bottom: 12px">
        <el-card shadow="never">
          <template #header>资金曲线 (已实现累计盈亏)</template>
          <div ref="equityRef" class="chart"></div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="12">
      <el-col :span="12" style="margin-bottom: 12px">
        <el-card shadow="never">
          <template #header>盈亏分布</template>
          <div ref="distRef" class="chart"></div>
        </el-card>
      </el-col>
      <el-col :span="12" style="margin-bottom: 12px">
        <el-card shadow="never">
          <template #header>当前持仓</template>
          <el-table :data="positions" size="small" max-height="320">
            <el-table-column label="股票">
              <template #default="{ row }">{{ row.name }} ({{ row.symbol }})</template>
            </el-table-column>
            <el-table-column prop="totalShares" label="持股" width="90" />
            <el-table-column label="浮盈">
              <template #default="{ row }">
                <span :class="pnlClass(row.floatingPnl)">{{ money(row.floatingPnl) }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import * as echarts from "echarts";
import { positionApi, statsApi } from "../api/index.js";
import type { DashboardStats, Position } from "../types.js";
import { money, percent, pnlClass } from "../utils/format.js";

const stats = ref<DashboardStats | null>(null);
const positions = ref<Position[]>([]);
const monthlyRef = ref<HTMLElement>();
const equityRef = ref<HTMLElement>();
const distRef = ref<HTMLElement>();

const cards = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return [
    { label: "总资产", value: money(s.totalAsset), cls: "" },
    { label: "总收益", value: money(s.totalPnl), cls: pnlClass(s.totalPnl) },
    { label: "本月收益", value: money(s.monthPnl), cls: pnlClass(s.monthPnl) },
    { label: "持仓市值", value: money(s.positionMarketValue), cls: "" },
    { label: "可用现金", value: money(s.availableCash), cls: "" },
    { label: "胜率", value: percent(s.winRate), cls: "" },
    { label: "执行计划率", value: percent(s.executionPlanRate), cls: "" },
    { label: "累计交易", value: String(s.tradeCount), cls: "" },
  ];
});

async function load() {
  const [s, pos] = await Promise.all([
    statsApi.dashboard(),
    positionApi.list(),
  ]);
  stats.value = s;
  positions.value = pos;

  const [monthly, equity, dist] = await Promise.all([
    statsApi.monthlyPnl(),
    statsApi.equityCurve(),
    statsApi.pnlDistribution(),
  ]);

  await nextTick();

  echarts.init(monthlyRef.value!).setOption({
    tooltip: { trigger: "axis" },
    grid: { left: 50, right: 20, top: 20, bottom: 40 },
    xAxis: { type: "category", data: monthly.map((m) => m.month) },
    yAxis: { type: "value" },
    series: [
      {
        type: "bar",
        data: monthly.map((m) => ({
          value: Number(m.pnl.toFixed(2)),
          itemStyle: { color: m.pnl >= 0 ? "#f56c6c" : "#2ba471" },
        })),
      },
    ],
  });

  echarts.init(equityRef.value!).setOption({
    tooltip: { trigger: "axis" },
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
    xAxis: { type: "category", data: equity.map((e) => e.date) },
    yAxis: { type: "value" },
    series: [
      {
        type: "line",
        smooth: true,
        areaStyle: { opacity: 0.1 },
        data: equity.map((e) => Number(e.realizedCumulative.toFixed(2))),
      },
    ],
  });

  echarts.init(distRef.value!).setOption({
    tooltip: { trigger: "item" },
    series: [
      {
        type: "pie",
        radius: ["40%", "65%"],
        data: dist.map((d) => ({ name: d.bucket, value: d.count })),
      },
    ],
  });
}

onMounted(load);
</script>
