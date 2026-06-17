<template>
  <div class="page">
    <el-row :gutter="12">
      <el-col :span="8">
        <el-card shadow="never">
          <template #header>新建回测任务</template>
          <el-form :model="form" label-width="90px">
            <el-form-item label="任务名称">
              <el-input v-model="form.name" placeholder="可留空自动生成" />
            </el-form-item>
            <el-form-item label="策略">
              <el-select v-model="form.strategy" style="width: 100%">
                <el-option label="MA 双均线策略" value="ma-cross" />
              </el-select>
            </el-form-item>
            <el-form-item label="股票代码">
              <el-input v-model="form.symbol" placeholder="002812" />
            </el-form-item>
            <el-form-item label="开始日期">
              <el-date-picker v-model="form.startDate" type="date" value-format="YYYYMMDD" style="width: 100%" />
            </el-form-item>
            <el-form-item label="结束日期">
              <el-date-picker v-model="form.endDate" type="date" value-format="YYYYMMDD" style="width: 100%" />
            </el-form-item>
            <el-form-item label="初始资金">
              <el-input-number v-model="form.initialCash" :step="10000" :controls="false" style="width: 100%" />
            </el-form-item>
            <el-row :gutter="8">
              <el-col :span="8">
                <el-form-item label="短周期" label-width="60px">
                  <el-input-number v-model="form.shortPeriod" :controls="false" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="长周期" label-width="60px">
                  <el-input-number v-model="form.longPeriod" :controls="false" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="手数" label-width="50px">
                  <el-input-number v-model="form.buyShares" :step="100" :controls="false" style="width: 100%" />
                </el-form-item>
              </el-col>
            </el-row>
            <el-button type="primary" :loading="running" style="width: 100%" @click="run">
              运行回测
            </el-button>
          </el-form>
        </el-card>
      </el-col>

      <el-col :span="16">
        <el-card shadow="never">
          <template #header>回测任务列表</template>
          <el-table :data="tasks" v-loading="loading" size="small" @row-click="select">
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="name" label="名称" min-width="160" show-overflow-tooltip />
            <el-table-column prop="symbols" label="标的" width="100" />
            <el-table-column label="收益率" width="100">
              <template #default="{ row }">
                <span :class="pnlClass(perf(row)?.totalReturn)">{{ percent(perf(row)?.totalReturn) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="最大回撤" width="100">
              <template #default="{ row }">{{ percent(perf(row)?.maxDrawdown) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 'success' ? 'success' : 'info'">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120">
              <template #default="{ row }">
                <el-button link type="primary" @click.stop="select(row)">查看</el-button>
                <el-button link type="danger" @click.stop="remove(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <template v-if="current">
      <el-row :gutter="12" style="margin-top: 12px">
        <el-col v-for="m in metrics" :key="m.label" :span="4" style="margin-bottom: 12px">
          <el-card class="stat-card" shadow="hover">
            <div class="label">{{ m.label }}</div>
            <div class="value" :class="m.cls" style="font-size: 18px">{{ m.value }}</div>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="12">
        <el-col :span="12" style="margin-bottom: 12px">
          <el-card shadow="never">
            <template #header>资金曲线</template>
            <div ref="equityRef" class="chart"></div>
          </el-card>
        </el-col>
        <el-col :span="12" style="margin-bottom: 12px">
          <el-card shadow="never">
            <template #header>回撤曲线</template>
            <div ref="ddRef" class="chart"></div>
          </el-card>
        </el-col>
      </el-row>

      <el-card shadow="never">
        <template #header>成交明细</template>
        <el-table :data="trades" size="small" max-height="360">
          <el-table-column prop="tradeDate" label="日期" width="120" />
          <el-table-column label="方向" width="80">
            <template #default="{ row }">
              <el-tag :type="row.direction === 'buy' ? 'success' : 'danger'" size="small">
                {{ row.direction === "buy" ? "买入" : "卖出" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="price" label="价格" width="100" />
          <el-table-column prop="shares" label="数量" width="100" />
          <el-table-column prop="fee" label="手续费" width="100" />
          <el-table-column prop="reason" label="原因" />
        </el-table>
      </el-card>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import * as echarts from "echarts";
import { ElMessage, ElMessageBox } from "element-plus";
import { backtestApi } from "../api/index.js";
import type { BacktestTask } from "../types.js";
import { money, percent, pnlClass } from "../utils/format.js";

const form = reactive({
  name: "",
  strategy: "ma-cross",
  symbol: "002812",
  startDate: "20220101",
  endDate: "20251231",
  initialCash: 100000,
  shortPeriod: 5,
  longPeriod: 20,
  buyShares: 1000,
});

const tasks = ref<BacktestTask[]>([]);
const loading = ref(false);
const running = ref(false);
const current = ref<BacktestTask | null>(null);
const trades = ref<Array<Record<string, any>>>([]);
const equityRef = ref<HTMLElement>();
const ddRef = ref<HTMLElement>();

function perf(task: BacktestTask): any {
  if (!task.resultJson) return null;
  try {
    return JSON.parse(task.resultJson);
  } catch {
    return null;
  }
}

const metrics = computed(() => {
  const p = current.value ? perf(current.value) : null;
  if (!p) return [];
  return [
    { label: "总收益率", value: percent(p.totalReturn), cls: pnlClass(p.totalReturn) },
    { label: "年化收益", value: percent(p.annualizedReturn), cls: pnlClass(p.annualizedReturn) },
    { label: "最大回撤", value: percent(p.maxDrawdown), cls: "pnl-down" },
    { label: "夏普比率", value: p.sharpe.toFixed(2), cls: "" },
    { label: "胜率", value: percent(p.winRate), cls: "" },
    { label: "盈亏比", value: p.profitFactor.toFixed(2), cls: "" },
    { label: "回合次数", value: String(p.roundTripCount), cls: "" },
    { label: "平均盈利", value: money(p.avgProfit), cls: "pnl-up" },
    { label: "平均亏损", value: money(p.avgLoss), cls: "pnl-down" },
    { label: "持仓天数", value: p.holdingDays.toFixed(1), cls: "" },
  ];
});

async function loadTasks() {
  loading.value = true;
  try {
    const res = await backtestApi.page({ pageNum: 1, pageSize: 50 });
    tasks.value = res.records;
  } finally {
    loading.value = false;
  }
}

async function run() {
  if (!form.symbol) {
    ElMessage.warning("请输入股票代码");
    return;
  }
  running.value = true;
  try {
    const res: any = await backtestApi.run({
      name: form.name || undefined,
      strategy: form.strategy,
      symbols: form.symbol.split(",").map((s) => s.trim()),
      startDate: form.startDate,
      endDate: form.endDate,
      initialCash: form.initialCash,
      params: {
        shortPeriod: form.shortPeriod,
        longPeriod: form.longPeriod,
        buyShares: form.buyShares,
      },
    });
    ElMessage.success("回测完成");
    await loadTasks();
    const task = tasks.value.find((t) => t.id === res.taskId);
    if (task) await select(task);
  } finally {
    running.value = false;
  }
}

async function select(task: BacktestTask) {
  current.value = await backtestApi.detail(task.id);
  trades.value = await backtestApi.trades(task.id);
  const equity = await backtestApi.equity(task.id);
  await nextTick();

  echarts.init(equityRef.value!).setOption({
    tooltip: { trigger: "axis" },
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
    xAxis: { type: "category", data: equity.map((e) => e.tradeDate) },
    yAxis: { type: "value", scale: true },
    series: [
      {
        type: "line",
        smooth: true,
        showSymbol: false,
        areaStyle: { opacity: 0.1 },
        data: equity.map((e) => Number(e.totalAsset.toFixed(2))),
      },
    ],
  });

  echarts.init(ddRef.value!).setOption({
    tooltip: { trigger: "axis" },
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
    xAxis: { type: "category", data: equity.map((e) => e.tradeDate) },
    yAxis: { type: "value", axisLabel: { formatter: (v: number) => (v * 100).toFixed(0) + "%" } },
    series: [
      {
        type: "line",
        showSymbol: false,
        areaStyle: { color: "#2ba471", opacity: 0.15 },
        lineStyle: { color: "#2ba471" },
        data: equity.map((e) => Number((e.drawdown ?? 0).toFixed(4))),
      },
    ],
  });
}

async function remove(task: BacktestTask) {
  await ElMessageBox.confirm("确认删除该任务?", "提示", { type: "warning" });
  await backtestApi.remove(task.id);
  if (current.value?.id === task.id) current.value = null;
  ElMessage.success("删除成功");
  loadTasks();
}

onMounted(loadTasks);
</script>
