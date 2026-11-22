import request from '@/utils/axios';

// 开放平台 (mini-app gateway). A mini-app calls /v1/gw/<app_id>/<path>; the
// server checks the path against the 转发规则 below, then forwards the call to
// the backend with the saved token and the signed X-TSDD-* user headers.

export interface GatewayRoute {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  kind: 'sync' | 'job';
  timeout_sec: number; // 0 = the app's default
}

export interface GatewayConfig {
  app_id: string;
  configured: boolean;
  enabled: number;
  base_url: string;
  auth_type: 'bearer' | 'header' | 'none';
  auth_header: string;
  token_hint: string;
  health_path: string;
  timeout_sec: number;
  rate_per_min: number;
  max_concurrency: number;
  max_resp_mb: number;
  scopes: string[];
  app_key_hint: string;
  secret_hint: string;
  gateway_path: string;
  allow_http: boolean;
  routes: GatewayRoute[];
}

const base = (app_id: string) => `/manager/workplace/gateways/${app_id}`;

export function gatewayGet(app_id: string) {
  return request({ url: base(app_id), method: 'get' });
}

// auth_token "" keeps the saved token; clear_token removes it.
export function gatewayPut(app_id: string, data: any) {
  return request({ url: base(app_id), method: 'put', data });
}

export function gatewayRoutesPut(app_id: string, routes: GatewayRoute[]) {
  return request({ url: `${base(app_id)}/routes`, method: 'put', data: { routes } });
}

// 超级管理员: App Key 和签名密钥明文
export function gatewayCredentialsGet(app_id: string) {
  return request({ url: `${base(app_id)}/credentials`, method: 'get' });
}

export function gatewayResetKey(app_id: string) {
  return request({ url: `${base(app_id)}/reset_key`, method: 'post' });
}

export function gatewayResetSecret(app_id: string) {
  return request({ url: `${base(app_id)}/reset_secret`, method: 'post' });
}

// 检查后端健康路径; 传入的字段覆盖已保存的 (保存前可先检查)
export function gatewayCheck(app_id: string, data: { base_url?: string; health_path?: string }) {
  return request({ url: `${base(app_id)}/check`, method: 'post', data });
}

// 以某个用户身份真实调用一次 (job 路由直接同步执行)
export function gatewayTest(app_id: string, data: { uid: string; method: string; path: string; body?: string }) {
  return request({ url: `${base(app_id)}/test`, method: 'post', data });
}

export function gatewayLogsGet(app_id: string, params: { errors?: 0 | 1; q?: string; page_index: number; page_size: number }) {
  return request({ url: `${base(app_id)}/logs`, method: 'get', params });
}
