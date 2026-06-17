<template>
  <div class="page">
    <div class="page-toolbar">
      <el-input
        v-model="query.symbol"
        placeholder="股票代码"
        clearable
        style="width: 140px"
        @keyup.enter="load"
      />
      <el-select
        v-model="query.direction"
        placeholder="方向"
        clearable
        style="width: 110px"
        @change="load"
      >
        <el-option label="买入" value="buy" />
        <el-option label="卖出" value="sell" />
      </el-select>
      <el-select
        v-model="query.isPlanTrade"
        placeholder="是否计划内"
        clearable
        style="width: 130px"
        @change="load"
      >
        <el-option label="计划内" value="true" />
        <el-option label="计划外" value="false" />
      </el-select>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        value-format="YYYY-MM-DD"
        start-placeholder="开始"
        end-placeholder="结束"
        style="width: 240px"
        @change="onDateChange"
      />
      <el-button type="primary" @click="load">查询</el-button>
      <div class="spacer"></div>
      <el-button @click="exportExcel">导出 Excel</el-button>
      <el-button type="success" @click="openCreate('buy')">新增买入</el-button>
      <el-button type="danger" @click="openCreate('sell')">新增卖出</el-button>
    </div>

    <el-table :data="rows" v-loading="loading" border stripe>
      <el-table-column prop="tradeDate" label="日期" width="110" />
      <el-table-column label="股票" width="140">
        <template #default="{ row }">{{ row.name }} ({{ row.symbol }})</template>
      </el-table-column>
      <el-table-column label="方向" width="80">
        <template #default="{ row }">
          <el-tag :type="row.direction === 'buy' ? 'success' : 'danger'" size="small">
            {{ row.direction === "buy" ? "买入" : "卖出" }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="price" label="价格" width="90" />
      <el-table-column prop="shares" label="数量" width="90" />
      <el-table-column label="金额" width="110">
        <template #default="{ row }">{{ money(row.amount) }}</template>
      </el-table-column>
      <el-table-column prop="fee" label="手续费" width="80" />
      <el-table-column prop="tax" label="税费" width="80" />
      <el-table-column label="计划内" width="80">
        <template #default="{ row }">
          <el-tag size="small" :type="row.isPlanTrade ? 'success' : 'info'">
            {{ row.isPlanTrade ? "是" : "否" }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="reason" label="原因" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="130" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      style="margin-top: 12px; justify-content: flex-end"
      layout="total, prev, pager, next"
      :total="total"
      :page-size="query.pageSize"
      :current-page="query.pageNum"
      @current-change="onPageChange"
    />

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px">
      <el-form :model="form" label-width="100px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="股票代码" required>
              <el-input v-model="form.symbol" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="股票名称" required>
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="方向" required>
              <el-select v-model="form.direction" style="width: 100%">
                <el-option label="买入" value="buy" />
                <el-option label="卖出" value="sell" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="交易日期" required>
              <el-date-picker
                v-model="form.tradeDate"
                type="date"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="价格" required>
              <el-input-number v-model="form.price" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="数量(股)" required>
              <el-input-number v-model="form.shares" :step="100" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="手续费">
              <el-input-number v-model="form.fee" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="税费">
              <el-input-number v-model="form.tax" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="计划内交易">
          <el-switch v-model="form.isPlanTrade" />
        </el-form-item>
        <el-form-item label="原因">
          <el-input v-model="form.reason" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="onSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { tradeRecordApi } from "../api/index.js";
import type { TradeRecord } from "../types.js";
import { money } from "../utils/format.js";
import { exportToCsv } from "../utils/export.js";

const route = useRoute();
const rows = ref<TradeRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const dateRange = ref<[string, string] | null>(null);
const query = reactive<Record<string, any>>({
  symbol: "",
  direction: "",
  isPlanTrade: "",
  startDate: "",
  endDate: "",
  pageNum: 1,
  pageSize: 10,
});

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive<any>({});
const dialogTitle = computed(() =>
  editing.value ? "编辑交易" : form.direction === "sell" ? "新增卖出" : "新增买入",
);

async function load() {
  loading.value = true;
  try {
    const res = await tradeRecordApi.page(query);
    rows.value = res.records;
    total.value = res.totalCount;
  } finally {
    loading.value = false;
  }
}

function onDateChange(v: [string, string] | null) {
  query.startDate = v?.[0] ?? "";
  query.endDate = v?.[1] ?? "";
  load();
}

function onPageChange(p: number) {
  query.pageNum = p;
  load();
}

function openCreate(direction: "buy" | "sell") {
  editing.value = false;
  Object.assign(form, {
    id: undefined,
    planId: undefined,
    symbol: "",
    name: "",
    direction,
    tradeDate: new Date().toISOString().slice(0, 10),
    price: undefined,
    shares: 100,
    fee: 0,
    tax: 0,
    reason: "",
    isPlanTrade: true,
  });
  dialogVisible.value = true;
}

function openEdit(row: TradeRecord) {
  editing.value = true;
  Object.assign(form, { ...row, isPlanTrade: row.isPlanTrade === 1 });
  dialogVisible.value = true;
}

async function onSubmit() {
  if (!form.symbol || !form.name || !form.price || !form.shares) {
    ElMessage.warning("代码、名称、价格、数量必填");
    return;
  }
  const payload = {
    planId: form.planId,
    symbol: form.symbol,
    name: form.name,
    direction: form.direction,
    tradeDate: form.tradeDate,
    price: Number(form.price),
    shares: Number(form.shares),
    fee: Number(form.fee) || 0,
    tax: Number(form.tax) || 0,
    reason: form.reason,
    isPlanTrade: !!form.isPlanTrade,
  };
  if (editing.value && form.id) {
    await tradeRecordApi.update(form.id, payload);
  } else {
    await tradeRecordApi.create(payload);
  }
  ElMessage.success("保存成功, 持仓已自动重算");
  dialogVisible.value = false;
  load();
}

async function onDelete(row: TradeRecord) {
  await ElMessageBox.confirm("确认删除该笔交易?", "提示", { type: "warning" });
  await tradeRecordApi.remove(row.id);
  ElMessage.success("删除成功");
  load();
}

async function exportExcel() {
  const res = await tradeRecordApi.page({ ...query, pageNum: 1, pageSize: 10000 });
  exportToCsv(
    "交易记录",
    ["日期", "代码", "名称", "方向", "价格", "数量", "金额", "手续费", "税费", "计划内", "原因"],
    res.records.map((r) => [
      r.tradeDate,
      r.symbol,
      r.name,
      r.direction === "buy" ? "买入" : "卖出",
      r.price,
      r.shares,
      r.amount,
      r.fee,
      r.tax,
      r.isPlanTrade ? "是" : "否",
      r.reason ?? "",
    ]),
  );
}

onMounted(() => {
  // 来自交易计划的 "复制为记录"
  if (route.query.symbol) {
    openCreate("buy");
    form.symbol = String(route.query.symbol);
    form.name = String(route.query.name ?? "");
    form.planId = route.query.planId ? Number(route.query.planId) : undefined;
    if (route.query.price) form.price = Number(route.query.price);
  }
  load();
});
</script>
