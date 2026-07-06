import { streamText , stepCountIs } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { randomUUID } from "crypto";

// 使用 openai 兼容的api 调用 llm
export async function POST(request: Request) {

    // 检测环境变量
    if (!process.env.LLM_API_KEY || !process.env.LLM_API_BASE_URL || !process.env.LLM_API_MODEL) {
        return new Response("未配置 LLM 参数, 对话不可用", { status: 500 });
    }


    const traceId = randomUUID();

    try {
        // ---- 第 1 步: 解析请求 ----
        const body = await request.json();

        const { messages: incomingMessages } = body;

        // ---- 第 2 步: 获取用户信息（从 Session/Cookie 解析） ----

        // ---- 第 3 步: 获取或创建会话 ----

        // ---- 第 4 步: 获取当前用户可用的 Skill 列表 ----


        // ---- 第 5 步: 配置 DeepSeek LLM ----
        //  
        const provider = createOpenAICompatible({
            apiKey: process.env.LLM_API_KEY ,
            baseURL: process.env.LLM_API_BASE_URL,
            name: "customer",
        });

        // ---- 第 8 步: 开始流式推理 ----
        // 使用配置的模型
        const options = {
            model: provider(process.env.LLM_API_MODEL) as any,

            system: "",

            stopWhen: stepCountIs(5), // 最多 5 次调用工具

            messages: incomingMessages.map((m: any) => ({
                role: m.role,
                content: m.content,
            })),
            // ---- 回调: 每完成一步推理时触发 ----
            onStepFinish: async () => {
                // 暂时不处理
            },
        };
        const result = streamText(options);

        // ---- 第 9 步: 以 SSE 格式返回给前端 ----
        return result.toTextStreamResponse();

    } catch (error) {
        // ---- 错误处理 ----
        console.error(`[${traceId}] Agent chat error:`, error);

        // 返回纯文本错误（不用 JSON，因为前端正在解析 SSE 流）
        return new Response(
            `event: error\ndata: ${JSON.stringify({
                code: 500,
                message: "AI 处理请求时出错，请重试",
                traceId,
            })}\n\n`,
            {
                headers: {
                    "Content-Type": "text/event-stream",
                    "Cache-Control": "no-cache",
                    Connection: "keep-alive",
                },
            }
        );
    }
}

