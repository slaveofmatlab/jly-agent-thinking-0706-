import type { WorkbenchRole } from '../types/shortage'

/** 根据 RoleNames 包含的关键字判断工作台角色 */
export function mapRoleNamesToWorkbenchRole(
  roleNames: string | undefined | null,
): WorkbenchRole | null {
  if (!roleNames) return null

  if (roleNames.includes('运营')) return 'ops'
  if (roleNames.includes('销售')) return 'sales'
  if (roleNames.includes('采购')) return 'procurement'

  return null
}
