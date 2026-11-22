// 应用管理 → 开放平台: which app to open. Not a URL query, because the header
// tabs are keyed by the full URL and each app_id would open another tab.
const pick = ref('');

export function useGatewayPick() {
  return pick;
}
