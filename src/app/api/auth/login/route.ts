import { DmsPlusService } from "@/server/integrations/plus-services";



export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {UserName: string, Password: string};
    const res = await new DmsPlusService('').login(body.UserName, body.Password);
    return new Response(JSON.stringify(res));
  } catch (error:unknown) {
    return new Response('身份认证失败: ' + error, { status: 401 });
  }
}
