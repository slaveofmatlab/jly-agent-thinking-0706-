import { getUserInfoFromRequest } from "@/server/utils/util";

/**
 * 接口2: 账号信息
 * 返回: { Id, UserName, Name, CompanyId, CompanyCode, Role, RoleNames, BranchId, BranchName }
 */
export async function POST(request: Request) {
  try {
    const user = await getUserInfoFromRequest(request);
    if (!user) return new Response("user not found", { status: 401 });


    // 提取前端 UserInfoResponse 需要的字段
    const roleNames = user.RoleNames || user.Roles?.map((r: any) => r.Name).join(",") || "";
    const role = user.Roles?.[0]?.Name || roleNames.split(",")[0] || "";

    const result = {
      Id: user.EmployeeId,
      UserName: user.UserName,
      Name: user.Name,
      CompanyId:  user.CompanyId,
      CompanyCode: "",
      Role: role,
      RoleNames: roleNames,
      BranchId: user.DefaultBranchId  ,
      BranchName: user.DefaultBranchName,
    };

    return new Response(JSON.stringify(result));
  } catch (error: unknown) {
    return new Response("身份认证失败: " + error, { status: 401 });
  }
}

