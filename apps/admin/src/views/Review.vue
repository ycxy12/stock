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
      <el-input
        v-model="query.tag"
        placeholder="标签"
        clearable
        style="width: 140px"
        @keyup.enter="load"
      />
      <el-select
        v-model="query.disciplineScore"
        placeholder="纪律分"
        clearable
        style="width: 110px"
        @change="load"
      >
        <el-option v-for="n in 5" :key="n" :label="n + ' 分'" :value="n" />
      </el-select>
      <el-select
        v-model="query.emotionScore"
        placeholder="情绪分"
        clearable
        style="width: 110px"
        @change="load"
      >
        <el-option v-for="n in 5" :key="n" :label="n + ' 分'" :value="n" />
      </el-select>
      <el-button type="primary" @click="load">查询</el-button>
      <div class="spacer"></div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增复盘</el-button>
    </div>

    <el-table :data="rows" v-loading="loading" border stripe>
      <el-table-column prop="reviewDate" label="日期" width="110" />
      <el-table-column label="股票" width="140">
        <template #default="{ row }">{{ row.name }} ({{ row.symbol }})</template>
      </el-table-column>
      <el-table-column prop="correctPoints" label="做对了什么" min-width="160" show-overflow-tooltip />
      <el-table-column prop="wrongPoints" label="做错了什么" min-width="160" show-overflow-tooltip />
      <el-table-column label="纪律分" width="80">
        <template #default="{ row }">{{ row.disciplineScore ?? "-" }}</template>
      </el-table-column>
      <el-table-column label="情绪分" width="80">
        <template #default="{ row }">{{ row.emotionScore ?? "-" }}</template>
      </el-table-column>
      <el-table-column label="标签" min-width="160">
        <template #default="{ row }">
          <el-tag v-for="t in row.tags" :key="t" size="small" style="margin: 2px">{{ t }}</el-tag>
        </template>
      </el-table-column>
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑复盘' : '新增复盘'" width="600px">
      <el-form :model="form" label-width="120px">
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
        <el-form-item label="复盘日期" required>
          <el-date-picker v-model="form.reviewDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="做对了什么">
          <el-input v-model="form.correctPoints" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="做错了什么">
          <el-input v-model="form.wrongPoints" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="纪律执行分">
          <el-rate v-model="form.disciplineScore" :max="5" />
        </el-form-item>
        <el-form-item label="情绪化程度">
          <el-rate v-model="form.emotionScore" :max="5" />
        </el-form-item>
        <el-form-item label="下次改进">
          <el-input v-model="form.improvement" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="标签">
          <el-select
            v-model="form.tags"
            multiple
            filterable
            allow-create
            default-first-option
            style="width: 100%"
            placeholder="可选择或输入"
          >
            <el-option v-for="t in tagOptions" :key="t" :label="t" :value="t" />
          </el-select>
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
import { reviewApi } from "../api/index.js";
import type { Review } from "../types.js";

const PRESET_TAGS = [
  "追高",
  "没止损",
  "买早了",
  "卖飞了",
  "仓位过重",
  "计划内交易",
  "逻辑正确",
  "板块不配合",
];

const rows = ref<Review[]>([]);
const total = ref(0);
const loading = ref(false);
const tagOptions = ref<string[]>([...PRESET_TAGS]);
const query = reactive<Record<string, any>>({
  symbol: "",
  tag: "",
  disciplineScore: "",
  emotionScore: "",
  pageNum: 1,
  pageSize: 10,
});

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive<any>({});

async function load() {
  loading.value = true;
  try {
    const res = await reviewApi.page(query);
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
    reviewDate: new Date().toISOString().slice(0, 10),
    correctPoints: "",
    wrongPoints: "",
    disciplineScore: 3,
    emotionScore: 3,
    improvement: "",
    tags: [],
  });
  dialogVisible.value = true;
}

function openEdit(row: Review) {
  editing.value = true;
  Object.assign(form, { ...row, tags: [...(row.tags || [])] });
  dialogVisible.value = true;
}

async function onSubmit() {
  if (!form.symbol || !form.name || !form.reviewDate) {
    ElMessage.warning("代码、名称、日期必填");
    return;
  }
  if (editing.value && form.id) {
    await reviewApi.update(form.id, form);
  } else {
    await reviewApi.create(form);
  }
  ElMessage.success("保存成功");
  dialogVisible.value = false;
  load();
}

async function onDelete(row: Review) {
  await ElMessageBox.confirm("确认删除该复盘?", "提示", { type: "warning" });
  await reviewApi.remove(row.id);
  ElMessage.success("删除成功");
  load();
}

onMounted(load);
</script>
