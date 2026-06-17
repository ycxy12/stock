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
        style="width: 130px"
        @change="load"
      >
        <el-option
          v-for="(label, value) in WATCH_STATUS_LABELS"
          :key="value"
          :label="label"
          :value="value"
        />
      </el-select>
      <el-select
        v-model="query.riskLevel"
        placeholder="风险等级"
        clearable
        style="width: 120px"
        @change="load"
      >
        <el-option
          v-for="(label, value) in RISK_LABELS"
          :key="value"
          :label="label"
          :value="value"
        />
      </el-select>
      <el-button type="primary" @click="load">查询</el-button>
      <div class="spacer"></div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增股票</el-button>
    </div>

    <el-table :data="rows" v-loading="loading" border stripe>
      <el-table-column prop="symbol" label="代码" width="100" />
      <el-table-column prop="name" label="名称" width="120" />
      <el-table-column prop="industry" label="行业" width="110" />
      <el-table-column prop="theme" label="主题" width="110" />
      <el-table-column prop="logic" label="关注逻辑" min-width="180" show-overflow-tooltip />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag size="small">{{ WATCH_STATUS_LABELS[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="风险" width="80">
        <template #default="{ row }">{{ RISK_LABELS[row.riskLevel] || row.riskLevel }}</template>
      </el-table-column>
      <el-table-column label="更新时间" width="170">
        <template #default="{ row }">{{ formatTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑股票' : '新增股票'" width="520px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="股票代码" required>
          <el-input v-model="form.symbol" />
        </el-form-item>
        <el-form-item label="股票名称" required>
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="行业">
          <el-input v-model="form.industry" />
        </el-form-item>
        <el-form-item label="主题">
          <el-input v-model="form.theme" />
        </el-form-item>
        <el-form-item label="关注逻辑">
          <el-input v-model="form.logic" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 100%">
            <el-option
              v-for="(label, value) in WATCH_STATUS_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="风险等级">
          <el-select v-model="form.riskLevel" style="width: 100%">
            <el-option
              v-for="(label, value) in RISK_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" />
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
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus } from "@element-plus/icons-vue";
import { watchlistApi } from "../api/index.js";
import { RISK_LABELS, WATCH_STATUS_LABELS, type Watchlist } from "../types.js";
import { formatTime } from "../utils/format.js";

const rows = ref<Watchlist[]>([]);
const total = ref(0);
const loading = ref(false);
const query = reactive<Record<string, any>>({
  keyword: "",
  status: "",
  riskLevel: "",
  pageNum: 1,
  pageSize: 10,
});

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive<Partial<Watchlist>>({});

async function load() {
  loading.value = true;
  try {
    const res = await watchlistApi.page(query);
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
    industry: "",
    theme: "",
    logic: "",
    status: "watching",
    riskLevel: "medium",
    remark: "",
  });
  dialogVisible.value = true;
}

function openEdit(row: Watchlist) {
  editing.value = true;
  Object.assign(form, row);
  dialogVisible.value = true;
}

async function onSubmit() {
  if (!form.symbol || !form.name) {
    ElMessage.warning("代码和名称必填");
    return;
  }
  if (editing.value && form.id) {
    await watchlistApi.update(form.id, form);
  } else {
    await watchlistApi.create(form);
  }
  ElMessage.success("保存成功");
  dialogVisible.value = false;
  load();
}

async function onDelete(row: Watchlist) {
  await ElMessageBox.confirm(`确认删除 ${row.name}?`, "提示", { type: "warning" });
  await watchlistApi.remove(row.id);
  ElMessage.success("删除成功");
  load();
}

onMounted(load);
</script>
