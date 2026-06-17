<template>
  <div class="page">
    <div class="page-toolbar">
      <el-input
        v-model="query.keyword"
        placeholder="代码/名称"
        clearable
        style="width: 180px"
        @keyup.enter="load"
      />
      <el-select
        v-model="query.status"
        placeholder="状态"
        clearable
        style="width: 120px"
        @change="load"
      >
        <el-option
          v-for="(label, value) in PLAN_STATUS_LABELS"
          :key="value"
          :label="label"
          :value="value"
        />
      </el-select>
      <el-select
        v-model="query.planType"
        placeholder="计划类型"
        clearable
        style="width: 130px"
        @change="load"
      >
        <el-option
          v-for="(label, value) in PLAN_TYPE_LABELS"
          :key="value"
          :label="label"
          :value="value"
        />
      </el-select>
      <el-button type="primary" @click="load">查询</el-button>
      <div class="spacer"></div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增计划</el-button>
    </div>

    <el-table :data="rows" v-loading="loading" border stripe>
      <el-table-column label="股票" width="140">
        <template #default="{ row }">{{ row.name }} ({{ row.symbol }})</template>
      </el-table-column>
      <el-table-column label="类型" width="100">
        <template #default="{ row }">{{ PLAN_TYPE_LABELS[row.planType] || row.planType }}</template>
      </el-table-column>
      <el-table-column label="买入区间" width="130">
        <template #default="{ row }">
          {{ row.buyPriceMin ?? "-" }} ~ {{ row.buyPriceMax ?? "-" }}
        </template>
      </el-table-column>
      <el-table-column prop="stopLossPrice" label="止损价" width="90" />
      <el-table-column prop="targetPrice1" label="目标价1" width="90" />
      <el-table-column prop="targetPrice2" label="目标价2" width="90" />
      <el-table-column label="计划仓位" width="90">
        <template #default="{ row }">{{ row.planPositionRatio != null ? (row.planPositionRatio * 100).toFixed(0) + "%" : "-" }}</template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag size="small" :type="statusTag(row.status)">{{ PLAN_STATUS_LABELS[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="240" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="success" @click="copyToRecord(row)">复制为记录</el-button>
          <el-button link type="warning" @click="setStatus(row, 'executed')">标记执行</el-button>
          <el-button link type="info" @click="setStatus(row, 'cancelled')">取消</el-button>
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑计划' : '新增计划'" width="600px">
      <el-form :model="form" label-width="100px">
        <el-form-item label="股票代码" required>
          <el-input v-model="form.symbol" />
        </el-form-item>
        <el-form-item label="股票名称" required>
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="计划类型" required>
          <el-select v-model="form.planType" style="width: 100%">
            <el-option
              v-for="(label, value) in PLAN_TYPE_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="买入理由" required>
          <el-input v-model="form.buyReason" type="textarea" :rows="2" />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="买入下限">
              <el-input-number v-model="form.buyPriceMin" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="买入上限">
              <el-input-number v-model="form.buyPriceMax" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="止损价" required>
              <el-input-number v-model="form.stopLossPrice" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="目标价1" required>
              <el-input-number v-model="form.targetPrice1" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="目标价2">
              <el-input-number v-model="form.targetPrice2" :controls="false" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="计划仓位" required>
          <el-input-number
            v-model="form.planPositionRatio"
            :min="0"
            :max="1"
            :step="0.05"
            :controls="false"
            style="width: 200px"
          />
          <span style="margin-left: 8px; color: #909399">0~1, 例 0.2 表示 20%</span>
        </el-form-item>
        <el-form-item label="无效条件">
          <el-input v-model="form.invalidCondition" type="textarea" :rows="2" />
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
import { onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { Plus } from "@element-plus/icons-vue";
import { tradePlanApi } from "../api/index.js";
import {
  PLAN_STATUS_LABELS,
  PLAN_TYPE_LABELS,
  type TradePlan,
} from "../types.js";

const router = useRouter();
const rows = ref<TradePlan[]>([]);
const total = ref(0);
const loading = ref(false);
const query = reactive<Record<string, any>>({
  keyword: "",
  status: "",
  planType: "",
  pageNum: 1,
  pageSize: 10,
});

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive<Partial<TradePlan>>({});

function statusTag(status: string) {
  return (
    {
      pending: "warning",
      executed: "success",
      cancelled: "info",
      expired: "danger",
    }[status] || "info"
  );
}

async function load() {
  loading.value = true;
  try {
    const res = await tradePlanApi.page(query);
    rows.value = res.records;
    total.value = res.totalCount;
  } finally {
    loading.value = false;
  }
}

function onPageChange(p: number) {
  query.pageNum = p;
  load();
}

function openCreate() {
  editing.value = false;
  Object.assign(form, {
    id: undefined,
    symbol: "",
    name: "",
    planType: "breakout",
    buyReason: "",
    buyPriceMin: undefined,
    buyPriceMax: undefined,
    stopLossPrice: undefined,
    targetPrice1: undefined,
    targetPrice2: undefined,
    planPositionRatio: 0.2,
    invalidCondition: "",
  });
  dialogVisible.value = true;
}

function openEdit(row: TradePlan) {
  editing.value = true;
  Object.assign(form, row);
  dialogVisible.value = true;
}

async function onSubmit() {
  if (
    !form.symbol ||
    !form.name ||
    !form.buyReason ||
    form.stopLossPrice == null ||
    form.targetPrice1 == null ||
    form.planPositionRatio == null
  ) {
    ElMessage.warning("买入理由、止损价、目标价、计划仓位为必填项");
    return;
  }
  if (editing.value && form.id) {
    await tradePlanApi.update(form.id, form);
  } else {
    await tradePlanApi.create(form);
  }
  ElMessage.success("保存成功");
  dialogVisible.value = false;
  load();
}

async function setStatus(row: TradePlan, status: string) {
  await tradePlanApi.updateStatus(row.id, status);
  ElMessage.success("状态已更新");
  load();
}

function copyToRecord(row: TradePlan) {
  router.push({
    name: "trade-record",
    query: {
      planId: String(row.id),
      symbol: row.symbol,
      name: row.name,
      price: String(row.buyPriceMin ?? row.targetPrice1 ?? ""),
    },
  });
}

onMounted(load);
</script>
