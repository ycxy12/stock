<template>
  <div class="page">
    <div class="page-toolbar">
      <el-button type="primary" @click="recalc">重算持仓</el-button>
      <div class="spacer"></div>
      <span style="color: #909399">第一版最新价可手动维护, 第二版接行情后自动更新</span>
    </div>

    <el-table :data="rows" v-loading="loading" border stripe>
      <el-table-column label="股票" width="160">
        <template #default="{ row }">{{ row.name }} ({{ row.symbol }})</template>
      </el-table-column>
      <el-table-column prop="totalShares" label="持股数量" width="100" />
      <el-table-column prop="availableShares" label="可用数量" width="100" />
      <el-table-column label="平均成本" width="100">
        <template #default="{ row }">{{ money(row.avgCost) }}</template>
      </el-table-column>
      <el-table-column label="最新价格" width="160">
        <template #default="{ row }">
          <el-input-number
            v-model="row.latestPrice"
            :controls="false"
            size="small"
            style="width: 100px"
            @change="(v: number) => updatePrice(row, v)"
          />
        </template>
      </el-table-column>
      <el-table-column label="市值" width="120">
        <template #default="{ row }">{{ money(row.marketValue) }}</template>
      </el-table-column>
      <el-table-column label="浮动盈亏" width="120">
        <template #default="{ row }">
          <span :class="pnlClass(row.floatingPnl)">{{ money(row.floatingPnl) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="浮盈比例" width="110">
        <template #default="{ row }">
          <span :class="pnlClass(row.floatingPnlRatio)">{{ percent(row.floatingPnlRatio) }}</span>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { positionApi } from "../api/index.js";
import type { Position } from "../types.js";
import { money, percent, pnlClass } from "../utils/format.js";

const rows = ref<Position[]>([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    rows.value = await positionApi.list();
  } finally {
    loading.value = false;
  }
}

async function recalc() {
  rows.value = await positionApi.recalculate();
  ElMessage.success("持仓已重算");
}

async function updatePrice(row: Position, price: number) {
  if (price == null) return;
  await positionApi.updatePrice(row.symbol, price);
  await load();
}

onMounted(load);
</script>
