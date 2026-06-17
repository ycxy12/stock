<template>
  <el-container style="height: 100vh">
    <el-aside width="210px" style="background: #001529">
      <div class="logo">个人交易系统</div>
      <el-menu
        :default-active="activeMenu"
        router
        background-color="#001529"
        text-color="#c0c4cc"
        active-text-color="#ffffff"
      >
        <el-menu-item
          v-for="item in menus"
          :key="item.path"
          :index="item.path"
        >
          <el-icon><component :is="item.icon" /></el-icon>
          <span>{{ item.title }}</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <span class="header-title">{{ currentTitle }}</span>
      </el-header>
      <el-main>
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { router } from "../router/index.js";

const route = useRoute();

const menus = router
  .getRoutes()
  .filter((r) => r.meta?.title && r.path !== "/")
  .map((r) => ({
    path: "/" + r.path.replace(/^\//, ""),
    title: r.meta!.title as string,
    icon: r.meta!.icon as string,
  }));

const activeMenu = computed(() => route.path);
const currentTitle = computed(
  () => (route.meta?.title as string) || "个人交易系统",
);
</script>

<style scoped>
.logo {
  height: 56px;
  line-height: 56px;
  text-align: center;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1px;
}
.header {
  background: #fff;
  display: flex;
  align-items: center;
  border-bottom: 1px solid #e8eaec;
}
.header-title {
  font-size: 16px;
  font-weight: 600;
}
:deep(.el-menu) {
  border-right: none;
}
</style>
