<template>
  <bd-page class="flex">
    <!-- 左侧: 应用列表 -->
    <div class="w-260px mr-12px el-card border-none flex-col box-border overflow-hidden">
      <div class="h-50px pl-12px pr-12px box-border flex items-center bd-title">
        <p class="m-0 font-600">开放平台</p>
      </div>
      <div class="p-8px">
        <el-input v-model="appKeyword" placeholder="搜索应用" clearable />
      </div>
      <div v-loading="loadApps" class="flex-1 overflow-auto p-8px pt-0">
        <el-empty v-if="!filteredApps.length && !loadApps" description="没有应用" :image-size="80" />
        <div
          v-for="a in filteredApps"
          :key="a.app_id"
          class="gw-app p-8px mb-6px rounded-6px cursor-pointer flex items-center"
          :class="{ 'is-active': current?.app_id === a.app_id }"
          @click="selectApp(a)"
        >
          <img v-if="a.icon" :src="iconURL(a.icon)" class="w-28px h-28px rounded-6px mr-8px flex-shrink-0" />
          <div class="min-w-0">
            <div class="truncate">{{ a.name }}</div>
            <div class="text-12px opacity-60 truncate">{{ jumpTypes[a.jump_type] || '网页' }}</div>
          </div>
        </div>
      </div>
      <div class="p-12px text-12px opacity-70 leading-18px">
        小程序调用
        <code>/v1/gw/&lt;app_id&gt;/路径</code>，服务器只转发「转发规则」里允许的方法和路径，并带上后端令牌和签名的用户信息。
      </div>
    </div>

    <!-- 右侧 -->
    <div class="flex-1 el-card border-none flex-col box-border overflow-hidden">
      <div class="h-50px pl-12px pr-12px box-border flex items-center justify-between bd-title">
        <div class="flex items-center min-w-0">
          <p class="m-0 font-600 truncate">{{ current ? current.name : '请选择应用' }}</p>
          <template v-if="current && cfg">
            <el-tag v-if="!cfg.configured" class="ml-12px" type="info">未接入</el-tag>
            <el-tag v-else-if="cfg.enabled === 1" class="ml-12px" type="success">已启用</el-tag>
            <el-tag v-else class="ml-12px" type="warning">已停用</el-tag>
            <el-tag v-if="cfg.allow_http" class="ml-6px" type="danger" effect="plain">调试模式: 允许 http 和内网地址</el-tag>
          </template>
        </div>
        <span v-if="current" class="text-12px opacity-60 truncate ml-12px">APP ID: {{ current.app_id }}</span>
      </div>

      <div v-if="current && cfg" v-loading="loadCfg" class="flex-1 overflow-hidden p-12px flex-col">
        <el-tabs v-model="tab" class="flex-1 flex-col overflow-hidden gw-tabs">
          <!-- 接入设置 -->
          <el-tab-pane label="接入设置" name="settings">
            <div class="overflow-auto flex-1 pr-8px">
              <el-form label-width="110px" class="max-w-760px">
                <el-form-item label="启用网关">
                  <el-switch v-model="form.enabled" :active-value="1" :inactive-value="0" />
                  <span class="ml-12px text-12px opacity-60">停用后小程序的所有转发调用返回 403</span>
                </el-form-item>
                <el-form-item label="后端地址" required>
                  <div class="flex w-full">
                    <el-input v-model="form.base_url" placeholder="https://api.example.com/v1" class="mr-8px" />
                    <el-button :loading="checking" @click="onCheck">检查连接</el-button>
                  </div>
                  <div class="text-12px opacity-60 leading-18px mt-4px">
                    规则路径接在后面，例如 <code>POST /orders</code> →
                    <code>{{ (form.base_url || 'https://api.example.com/v1') + '/orders' }}</code>
                  </div>
                  <div v-if="checkResult" class="text-12px mt-4px" :class="checkResult.ok ? 'text-green-600' : 'text-red-500'">
                    {{ checkResult.ok ? '连接正常' : '连接失败' }} · {{ checkResult.url }}
                    <template v-if="checkResult.status"> · HTTP {{ checkResult.status }}</template>
                    · {{ checkResult.ms }}ms
                    <template v-if="checkResult.error"> · {{ checkResult.error }}</template>
                  </div>
                </el-form-item>
                <el-form-item label="健康检查路径">
                  <el-input v-model="form.health_path" placeholder="/health（检查连接时 GET 这个路径）" />
                </el-form-item>

                <el-divider content-position="left">后端鉴权</el-divider>
                <el-form-item label="鉴权方式">
                  <el-radio-group v-model="form.auth_type">
                    <el-radio label="bearer">Authorization: Bearer</el-radio>
                    <el-radio label="header">自定义请求头</el-radio>
                    <el-radio label="none">不需要</el-radio>
                  </el-radio-group>
                </el-form-item>
                <el-form-item v-if="form.auth_type === 'header'" label="请求头名" required>
                  <el-input v-model="form.auth_header" placeholder="X-Api-Key" />
                </el-form-item>
                <el-form-item v-if="form.auth_type !== 'none'" label="后端令牌">
                  <div class="flex items-center w-full">
                    <el-input
                      v-model="form.auth_token"
                      type="password"
                      show-password
                      autocomplete="new-password"
                      :disabled="form.clear_token"
                      :placeholder="
                        cfg.token_hint ? `已保存 ${cfg.token_hint}，留空不修改` : '小程序后端的 API 令牌（只保存在服务器）'
                      "
                    />
                    <el-checkbox v-if="cfg.token_hint" v-model="form.clear_token" class="ml-12px">清除</el-checkbox>
                  </div>
                </el-form-item>

                <el-divider content-position="left">用户信息</el-divider>
                <el-form-item label="可申请字段">
                  <el-checkbox-group v-model="form.scopes">
                    <el-checkbox label="name">昵称</el-checkbox>
                    <el-checkbox label="avatar">头像</el-checkbox>
                    <el-checkbox label="phone" :disabled="!isSuper && !cfg.scopes.includes('phone')">
                      手机号{{ isSuper ? '' : '（需超级管理员）' }}
                    </el-checkbox>
                  </el-checkbox-group>
                  <div class="text-12px opacity-60 leading-18px w-full">
                    每次调用都带 <code>X-TSDD-OpenID</code>（每个小程序不同）。勾选的字段在用户同意后才会通过
                    <code>X-TSDD-Name</code> 等请求头发给后端。
                  </div>
                </el-form-item>

                <el-divider content-position="left">限制</el-divider>
                <el-form-item label="超时">
                  <el-input-number v-model="form.timeout_sec" :min="1" :max="300" controls-position="right" />
                  <span class="ml-8px">秒</span>
                </el-form-item>
                <el-form-item label="每用户限速">
                  <el-input-number v-model="form.rate_per_min" :min="1" :max="100000" controls-position="right" />
                  <span class="ml-8px">次 / 分钟</span>
                </el-form-item>
                <el-form-item label="最大并发">
                  <el-input-number v-model="form.max_concurrency" :min="1" :max="1000" controls-position="right" />
                  <span class="ml-8px">个请求（超出返回 503）</span>
                </el-form-item>
                <el-form-item label="最大响应">
                  <el-input-number v-model="form.max_resp_mb" :min="1" :max="50" controls-position="right" />
                  <span class="ml-8px">MB</span>
                </el-form-item>
                <el-form-item>
                  <el-button @click="resetForm">撤销</el-button>
                  <el-button type="primary" :loading="saving" @click="onSave">{{
                    cfg.configured ? '保存' : '创建网关'
                  }}</el-button>
                </el-form-item>
              </el-form>

              <!-- 凭证 -->
              <template v-if="cfg.configured">
                <el-divider content-position="left">凭证（给小程序后端）</el-divider>
                <el-descriptions :column="1" border class="max-w-760px mb-12px">
                  <el-descriptions-item label="App ID">{{ cfg.app_id }}</el-descriptions-item>
                  <el-descriptions-item label="App Key">
                    <div class="flex items-center justify-between">
                      <code>{{ creds?.app_key || cfg.app_key_hint }}</code>
                      <span v-if="isSuper">
                        <el-button link type="danger" @click="onReset('key')">重置</el-button>
                      </span>
                    </div>
                  </el-descriptions-item>
                  <el-descriptions-item label="签名密钥">
                    <div class="flex items-center justify-between">
                      <code>{{ creds?.sign_secret || cfg.secret_hint }}</code>
                      <span v-if="isSuper">
                        <el-button link type="primary" @click="onShowCreds">{{ creds ? '隐藏' : '查看' }}</el-button>
                        <el-button link type="danger" @click="onReset('secret')">重置</el-button>
                      </span>
                    </div>
                  </el-descriptions-item>
                </el-descriptions>
                <div class="text-12px opacity-60 leading-18px max-w-760px">
                  后端用签名密钥校验 <code>X-TSDD-Signature</code>：
                  <code>sha256=HMAC_SHA256(密钥, app_id\nopenid\ntimestamp\nnonce\nMETHOD\n路径?查询\nsha256(body))</code>。
                  {{ isSuper ? '' : '查看和重置凭证需要超级管理员。' }}
                </div>
              </template>
            </div>
          </el-tab-pane>

          <!-- 转发规则 -->
          <el-tab-pane :label="`转发规则 (${routes.length})`" name="routes" :disabled="!cfg.configured">
            <div class="flex items-center justify-between mb-12px">
              <div class="text-12px opacity-70 leading-18px">
                只有列表里的方法 + 路径会被转发，其余返回 403。<code>:name</code> 匹配一段路径，如 <code>/orders/:id</code>。
                「任务」类型立即返回 <code>job_id</code>，结果用 <code>/v1/gateway/jobs/&lt;job_id&gt;</code> 查询。
              </div>
              <el-space class="ml-12px flex-shrink-0">
                <el-button @click="addRoute">添加规则</el-button>
                <el-button :disabled="!routesDirty" @click="resetRoutes">撤销</el-button>
                <el-button type="primary" :disabled="!routesDirty" :loading="savingRoutes" @click="saveRoutes">保存</el-button>
              </el-space>
            </div>
            <el-table :data="routes" :border="true" height="100%">
              <el-table-column type="index" width="50" align="center" />
              <el-table-column label="方法" width="120">
                <template #default="{ row }">
                  <el-select v-model="row.method">
                    <el-option v-for="m in methods" :key="m" :label="m" :value="m" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="路径" min-width="200">
                <template #default="{ row }">
                  <el-input v-model="row.path" placeholder="/orders/:id" :class="{ 'gw-bad': routeError(row) }" />
                  <div v-if="routeError(row)" class="text-12px text-red-500 mt-2px">{{ routeError(row) }}</div>
                </template>
              </el-table-column>
              <el-table-column label="类型" width="120">
                <template #default="{ row }">
                  <el-select v-model="row.kind">
                    <el-option label="同步" value="sync" />
                    <el-option label="任务" value="job" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="超时(秒)" width="130">
                <template #default="{ row }">
                  <el-input-number v-model="row.timeout_sec" :min="0" :max="300" controls-position="right" class="!w-full" />
                </template>
              </el-table-column>
              <el-table-column label="转发到" min-width="240">
                <template #default="{ row }">
                  <span class="text-12px opacity-70 break-all">{{ row.method }} {{ cfg.base_url }}{{ row.path }}</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="150" align="center">
                <template #default="{ $index }">
                  <el-button link :disabled="$index === 0" @click="moveRoute($index, -1)">上移</el-button>
                  <el-button link :disabled="$index === routes.length - 1" @click="moveRoute($index, 1)">下移</el-button>
                  <el-button link type="danger" @click="routes.splice($index, 1)">删除</el-button>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="还没有转发规则，小程序的所有调用都会返回 403" :image-size="80" />
              </template>
            </el-table>
            <div class="text-12px opacity-60 mt-8px">超时填 0 使用接入设置里的超时（{{ cfg.timeout_sec }} 秒）。</div>
          </el-tab-pane>

          <!-- 调试 -->
          <el-tab-pane label="调试" name="test" :disabled="!cfg.configured">
            <div class="overflow-auto flex-1 pr-8px">
              <el-form label-width="90px" class="max-w-760px">
                <el-form-item label="测试用户" required>
                  <el-select
                    v-model="test.uid"
                    filterable
                    remote
                    :remote-method="searchTestUsers"
                    :loading="loadTestUsers"
                    placeholder="输入名称 / 手机号 / 短号搜索"
                    class="w-full"
                  >
                    <el-option
                      v-for="u in testUsers"
                      :key="u.uid"
                      :label="`${u.name} (${u.phone || u.short_no})`"
                      :value="u.uid"
                    />
                  </el-select>
                </el-form-item>
                <el-form-item label="请求">
                  <div class="flex w-full">
                    <el-select v-model="test.method" class="!w-110px mr-8px">
                      <el-option v-for="m in methods" :key="m" :label="m" :value="m" />
                    </el-select>
                    <el-autocomplete
                      v-model="test.path"
                      :fetch-suggestions="routeSuggestions"
                      placeholder="/orders/42?x=1"
                      class="flex-1"
                      @select="(r: any) => (test.method = r.method)"
                    />
                  </div>
                </el-form-item>
                <el-form-item v-if="test.method !== 'GET'" label="请求体">
                  <el-input v-model="test.body" type="textarea" :rows="4" placeholder='{"item": 3}' class="gw-mono" />
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" :loading="testing" @click="onTest">发送</el-button>
                  <span class="ml-12px text-12px opacity-60">真实调用后端（会记入调用日志），任务类型在这里直接同步执行</span>
                </el-form-item>
              </el-form>

              <div v-if="testResult" class="max-w-960px">
                <el-alert
                  :type="testResult.ok ? 'success' : 'error'"
                  :closable="false"
                  :title="`HTTP ${testResult.status ?? '-'}${testResult.ms != null ? ' · ' + testResult.ms + 'ms' : ''}${
                    testResult.error ? ' · ' + testResult.error : ''
                  }`"
                  :description="testResult.url"
                  class="mb-12px"
                />
                <template v-if="testResult.sent_headers">
                  <p class="m-0 mb-6px font-600">发给后端的请求头（令牌已打码）</p>
                  <el-table :data="sentHeaders" :border="true" size="small" class="mb-12px">
                    <el-table-column prop="k" label="Header" width="220" />
                    <el-table-column prop="v" label="值">
                      <template #default="{ row }"
                        ><span class="gw-mono break-all">{{ row.v }}</span></template
                      >
                    </el-table-column>
                  </el-table>
                </template>
                <template v-if="testResult.body != null">
                  <p class="m-0 mb-6px font-600">
                    后端响应 <span class="opacity-60 font-400 text-12px">{{ testResult.content_type }}</span>
                  </p>
                  <pre class="gw-pre gw-mono">{{ prettyBody }}</pre>
                </template>
              </div>
            </div>
          </el-tab-pane>

          <!-- 调用日志 -->
          <el-tab-pane label="调用日志" name="logs" :disabled="!cfg.configured">
            <div class="flex items-center mb-12px">
              <el-input
                v-model="logQuery.q"
                placeholder="OpenID 或路径"
                clearable
                class="!w-260px mr-12px"
                @keyup.enter="getLogs(1)"
              />
              <el-checkbox v-model="logErrorsOnly" class="mr-12px" @change="getLogs(1)">只看错误</el-checkbox>
              <el-button type="primary" @click="getLogs(1)">查询</el-button>
              <span class="ml-auto text-12px opacity-60">保留 7 天</span>
            </div>
            <el-table v-loading="loadLogs" :data="logs" :border="true" height="100%">
              <el-table-column prop="time" label="时间" width="180" />
              <el-table-column prop="method" label="方法" width="80" />
              <el-table-column prop="path" label="路径" min-width="200" />
              <el-table-column label="状态" width="90" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.status >= 500 ? 'danger' : row.status >= 400 ? 'warning' : 'success'" size="small">{{
                    row.status
                  }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="ms" label="耗时(ms)" width="100" align="right" />
              <el-table-column prop="openid" label="OpenID" min-width="230" />
            </el-table>
            <div class="flex justify-end mt-12px">
              <el-pagination
                v-model:current-page="logQuery.page_index"
                :page-size="logQuery.page_size"
                layout="total, prev, pager, next"
                :total="logTotal"
                @current-change="getLogs()"
              />
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
      <el-empty v-else-if="!current" class="flex-1" description="在左侧选择一个应用" />
      <div v-else v-loading="true" class="flex-1" />
    </div>
  </bd-page>
</template>

<route lang="yaml">
meta:
  title: 开放平台
  isAffix: false
</route>

<script lang="ts" setup>
import { ElMessage, ElMessageBox } from 'element-plus';
import { BU_DOU_CONFIG } from '@/config';
import { useUserStore } from '@/stores/modules/user';
import { useGatewayPick } from '@/hooks/useGatewayPick';
import { appGet } from '@/api/workplace/app';
import { userListGet } from '@/api/user';
import {
  type GatewayConfig,
  type GatewayRoute,
  gatewayGet,
  gatewayPut,
  gatewayRoutesPut,
  gatewayCredentialsGet,
  gatewayResetKey,
  gatewayResetSecret,
  gatewayCheck,
  gatewayTest,
  gatewayLogsGet
} from '@/api/workplace/gateway';

interface App {
  app_id: string;
  name: string;
  icon: string;
  jump_type: number;
}

const gatewayPick = useGatewayPick();
const userStore = useUserStore();
const isSuper = computed(() => userStore.userInfo?.role === 'superAdmin');

const jumpTypes: Record<number, string> = { 0: '网页', 1: 'APP', 2: '小程序' };
const methods = ['GET', 'POST', 'PUT', 'DELETE'] as const;
const iconURL = (icon: string) => (icon.startsWith('http') ? icon : `${BU_DOU_CONFIG.APP_URL}${icon}`);
const errMsg = (err: any) => ElMessage.error(err?.msg || '操作失败');

/** 应用列表 */
const apps = ref<App[]>([]);
const loadApps = ref(false);
const appKeyword = ref('');
const current = ref<App | null>(null);
const tab = ref('settings');

const filteredApps = computed(() => {
  const k = appKeyword.value.trim().toLowerCase();
  return k ? apps.value.filter(a => a.name.toLowerCase().includes(k) || a.app_id.includes(k)) : apps.value;
});

const selectApp = (a: App) => {
  if (current.value?.app_id === a.app_id) return;
  if (routesDirty.value && !window.confirm('转发规则还没有保存，确定离开？')) return;
  current.value = a;
  creds.value = null;
  checkResult.value = null;
  testResult.value = null;
  logs.value = [];
  loadConfig();
};

/** 网关设置 */
const cfg = ref<GatewayConfig | null>(null);
const loadCfg = ref(false);
const saving = ref(false);
const form = reactive({
  enabled: 0,
  base_url: '',
  auth_type: 'bearer' as GatewayConfig['auth_type'],
  auth_header: '',
  auth_token: '',
  clear_token: false,
  health_path: '',
  timeout_sec: 10,
  rate_per_min: 60,
  max_concurrency: 32,
  max_resp_mb: 5,
  scopes: [] as string[]
});

const applyConfig = (c: GatewayConfig) => {
  cfg.value = c;
  resetForm();
  savedRoutes.value = (c.routes || []).map(r => ({ ...r }));
  resetRoutes();
};

const resetForm = () => {
  const c = cfg.value!;
  Object.assign(form, {
    enabled: c.enabled,
    base_url: c.base_url,
    auth_type: c.auth_type || 'bearer',
    auth_header: c.auth_header,
    auth_token: '',
    clear_token: false,
    health_path: c.health_path,
    timeout_sec: c.timeout_sec,
    rate_per_min: c.rate_per_min,
    max_concurrency: c.max_concurrency,
    max_resp_mb: c.max_resp_mb,
    scopes: [...(c.scopes || [])]
  });
};

const loadConfig = async () => {
  const appID = current.value!.app_id;
  cfg.value = null;
  loadCfg.value = true;
  try {
    const c = (await gatewayGet(appID)) as any as GatewayConfig;
    if (current.value?.app_id !== appID) return;
    applyConfig(c);
    if (!c.configured) tab.value = 'settings';
  } catch (err) {
    errMsg(err);
  } finally {
    loadCfg.value = false;
  }
};

const onSave = async () => {
  if (form.enabled === 1 && !form.base_url.trim()) return ElMessage.info('启用网关前请填写后端地址');
  if (form.auth_type === 'header' && !form.auth_header.trim()) return ElMessage.info('请填写请求头名');
  saving.value = true;
  try {
    const wasConfigured = cfg.value!.configured;
    const c = (await gatewayPut(current.value!.app_id, { ...form })) as any as GatewayConfig;
    applyConfig(c);
    ElMessage.success(wasConfigured ? '已保存，立即生效' : '网关已创建，接下来添加转发规则');
    if (!wasConfigured) tab.value = 'routes';
  } catch (err) {
    errMsg(err);
  } finally {
    saving.value = false;
  }
};

const checking = ref(false);
const checkResult = ref<any>(null);
const onCheck = async () => {
  if (!form.base_url.trim()) return ElMessage.info('请填写后端地址');
  checking.value = true;
  checkResult.value = null;
  try {
    checkResult.value = await gatewayCheck(current.value!.app_id, { base_url: form.base_url, health_path: form.health_path });
  } catch (err) {
    errMsg(err);
  } finally {
    checking.value = false;
  }
};

/** 凭证 (超级管理员) */
const creds = ref<{ app_key: string; sign_secret: string } | null>(null);
const onShowCreds = async () => {
  if (creds.value) return (creds.value = null);
  try {
    creds.value = (await gatewayCredentialsGet(current.value!.app_id)) as any;
  } catch (err) {
    errMsg(err);
  }
};

const onReset = (what: 'key' | 'secret') => {
  const label = what === 'key' ? 'App Key' : '签名密钥';
  ElMessageBox.confirm(`重置后旧的 ${label} 立即失效，小程序后端需要换成新的。确定重置？`, `重置${label}`, {
    type: 'warning',
    confirmButtonText: '重置',
    cancelButtonText: '取消'
  })
    .then(async () => {
      try {
        const appID = current.value!.app_id;
        const res: any = what === 'key' ? await gatewayResetKey(appID) : await gatewayResetSecret(appID);
        await loadConfig();
        creds.value = (await gatewayCredentialsGet(appID)) as any;
        ElMessage.success(`已重置，新的 ${label}: ${res.app_key || res.sign_secret}`);
      } catch (err) {
        errMsg(err);
      }
    })
    .catch(() => {});
};

/** 转发规则 */
const routes = ref<GatewayRoute[]>([]);
const savedRoutes = ref<GatewayRoute[]>([]);
const savingRoutes = ref(false);
const routesDirty = computed(() => JSON.stringify(routes.value) !== JSON.stringify(savedRoutes.value));

const resetRoutes = () => (routes.value = savedRoutes.value.map(r => ({ ...r })));
const addRoute = () => routes.value.push({ method: 'POST', path: '/', kind: 'sync', timeout_sec: 0 });
const moveRoute = (i: number, d: number) => {
  const list = routes.value;
  [list[i], list[i + d]] = [list[i + d], list[i]];
};

// Same rules as the server's gwCheckRoutePattern, so mistakes show while typing.
const routeError = (r: GatewayRoute): string => {
  const p = r.path.trim();
  if (!p.startsWith('/')) return '路径要以 / 开头';
  if (p.length > 1 && p.endsWith('/')) return '路径不能以 / 结尾';
  if (/[?#*\\\s]/.test(p)) return '路径不能包含 ? # * \\ 或空格';
  const segs = p.split('/').slice(1);
  if (p !== '/' && segs.some(s => s === '' || s === '.' || s === '..')) return '路径不能有空段、. 或 ..';
  if (segs.some(s => s === ':')) return '参数写成 :name';
  if (p.length > 200) return '路径过长';
  const dup = routes.value.filter(x => x.method === r.method && x.path.trim() === p).length > 1;
  return dup ? '重复的规则' : '';
};

const saveRoutes = async () => {
  if (routes.value.some(r => routeError(r))) return ElMessage.info('请先修正标红的规则');
  savingRoutes.value = true;
  try {
    const c = (await gatewayRoutesPut(
      current.value!.app_id,
      routes.value.map(r => ({ ...r, path: r.path.trim() }))
    )) as any as GatewayConfig;
    cfg.value = c;
    savedRoutes.value = (c.routes || []).map(r => ({ ...r }));
    resetRoutes();
    ElMessage.success('已保存，立即生效');
  } catch (err) {
    errMsg(err);
  } finally {
    savingRoutes.value = false;
  }
};

/** 调试 */
const test = reactive({ uid: '', method: 'GET', path: '', body: '' });
const testUsers = ref<any[]>([]);
const loadTestUsers = ref(false);
const testing = ref(false);
const testResult = ref<any>(null);

const searchTestUsers = async (keyword: string) => {
  loadTestUsers.value = true;
  try {
    const res: any = await userListGet({ keyword, page_index: 1, page_size: 20 });
    testUsers.value = res.list || [];
  } finally {
    loadTestUsers.value = false;
  }
};

const routeSuggestions = (q: string, cb: (list: any[]) => void) => {
  const list = savedRoutes.value.filter(r => !q || r.path.includes(q)).map(r => ({ value: r.path, method: r.method }));
  cb(list);
};

const onTest = async () => {
  if (!test.uid) return ElMessage.info('请选择测试用户');
  if (!test.path.trim().startsWith('/')) return ElMessage.info('路径要以 / 开头');
  testing.value = true;
  testResult.value = null;
  try {
    testResult.value = await gatewayTest(current.value!.app_id, {
      uid: test.uid,
      method: test.method,
      path: test.path.trim(),
      body: test.method === 'GET' ? '' : test.body
    });
  } catch (err) {
    errMsg(err);
  } finally {
    testing.value = false;
  }
};

const sentHeaders = computed(() =>
  Object.entries(testResult.value?.sent_headers || {})
    .map(([k, v]) => ({ k, v }))
    .sort((a, b) => a.k.localeCompare(b.k))
);
const prettyBody = computed(() => {
  const b = testResult.value?.body ?? '';
  try {
    return JSON.stringify(JSON.parse(b), null, 2);
  } catch {
    return b;
  }
});

/** 调用日志 */
const logs = ref<any[]>([]);
const logTotal = ref(0);
const loadLogs = ref(false);
const logErrorsOnly = ref(false);
const logQuery = reactive({ q: '', page_index: 1, page_size: 20 });

const getLogs = async (page?: number) => {
  if (page) logQuery.page_index = page;
  loadLogs.value = true;
  try {
    const res: any = await gatewayLogsGet(current.value!.app_id, { ...logQuery, errors: logErrorsOnly.value ? 1 : 0 });
    logs.value = res.list || [];
    logTotal.value = res.count || 0;
  } catch (err) {
    errMsg(err);
  } finally {
    loadLogs.value = false;
  }
};

watch(tab, t => {
  if (t === 'logs' && current.value) getLogs(1);
});

onMounted(async () => {
  loadApps.value = true;
  try {
    const res: any = await appGet({ page_index: 1, page_size: 1000 });
    apps.value = res.list || [];
  } catch (err) {
    errMsg(err);
  } finally {
    loadApps.value = false;
  }
  const first = apps.value.find(a => a.app_id === gatewayPick.value) || apps.value[0];
  gatewayPick.value = '';
  if (first) selectApp(first);
});

// 从应用管理点「开放平台」进来 (页面已缓存时 onMounted 不会再跑)
watch(gatewayPick, id => {
  const a = id && apps.value.find(x => x.app_id === id);
  if (!a) return;
  gatewayPick.value = '';
  selectApp(a);
});
</script>

<style scoped>
.gw-app {
  border: 1px solid var(--el-border-color-lighter);
}
.gw-app:hover {
  border-color: var(--el-color-primary-light-5);
}
.gw-app.is-active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
.gw-tabs :deep(.el-tabs__content) {
  flex: 1;
  overflow: hidden;
}
.gw-tabs :deep(.el-tab-pane) {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.gw-bad :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--el-color-danger) inset;
}
.gw-mono,
.gw-mono :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
.gw-pre {
  margin: 0;
  padding: 12px;
  max-height: 420px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
  border-radius: 6px;
  background: var(--el-fill-color-light);
}
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  padding: 0 3px;
  border-radius: 3px;
  background: var(--el-fill-color);
}
</style>
