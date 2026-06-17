import axios from "axios";
import { ElMessage } from "element-plus";

export interface ApiResult<T> {
  code: number;
  msg: string;
  data: T;
  success: boolean;
}

export interface PageResult<T> {
  records: T[];
  totalCount: number;
  pageNum: number;
  pageSize: number;
}

const instance = axios.create({
  baseURL: "/api",
  timeout: 30000,
});

instance.interceptors.response.use(
  (response) => {
    const body = response.data as ApiResult<unknown>;
    if (body && typeof body === "object" && "success" in body) {
      if (!body.success) {
        ElMessage.error(body.msg || "请求失败");
        return Promise.reject(new Error(body.msg));
      }
    }
    return response;
  },
  (error) => {
    ElMessage.error(error.message || "网络错误");
    return Promise.reject(error);
  },
);

export async function get<T>(
  url: string,
  params?: Record<string, unknown>,
): Promise<T> {
  const res = await instance.get<ApiResult<T>>(url, { params });
  return res.data.data;
}

export async function post<T>(url: string, data?: unknown): Promise<T> {
  const res = await instance.post<ApiResult<T>>(url, data);
  return res.data.data;
}

export async function put<T>(url: string, data?: unknown): Promise<T> {
  const res = await instance.put<ApiResult<T>>(url, data);
  return res.data.data;
}

export async function del<T>(url: string): Promise<T> {
  const res = await instance.delete<ApiResult<T>>(url);
  return res.data.data;
}
