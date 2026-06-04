import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { messages, apiKey, baseUrl, model, temperature, maxTokens, systemPrompt } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Invalid messages format" },
        { status: 400 }
      );
    }

    // 如果没有 API Key，返回模拟响应
    if (!apiKey) {
      return createMockResponse(messages);
    }

    // 调用 AI API
    return await callLLM(messages, {
      apiKey,
      baseUrl: baseUrl || "https://api.deepseek.com",
      model: model || "deepseek-chat",
      temperature: temperature ?? 0.7,
      maxTokens: maxTokens ?? 4096,
      systemPrompt,
    });
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

interface LLMConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt?: string;
}

async function callLLM(messages: any[], config: LLMConfig) {
  const encoder = new TextEncoder();
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();

  // 构建消息列表，如果有 systemPrompt 则插入到最前面
  const apiMessages = config.systemPrompt
    ? [{ role: "system", content: config.systemPrompt }, ...messages]
    : messages;

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: apiMessages.map((m) => ({ role: m.role, content: m.content })),
        temperature: config.temperature,
        max_tokens: config.maxTokens,
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "API request failed");
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error("No reader available");

    // 处理流式响应
    (async () => {
      try {
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            await writer.write(encoder.encode("data: [DONE]\n\n"));
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n").filter((line) => line.trim());

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") {
                await writer.write(encoder.encode("data: [DONE]\n\n"));
                continue;
              }

              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) {
                  await writer.write(
                    encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
                  );
                }
              } catch (e) {
                // 忽略解析错误
              }
            }
          }
        }
      } finally {
        await writer.close();
      }
    })();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    await writer.write(
      encoder.encode(`data: ${JSON.stringify({ error: errorMessage })}\n\n`)
    );
    await writer.close();
  }

  return new Response(stream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

function createMockResponse(messages: any[]) {
  const encoder = new TextEncoder();
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();

  const lastMessage = messages[messages.length - 1]?.content || "";
  
  // 模拟 AI 回复
  const mockResponses: Record<string, string> = {
    "你好": "你好！我是 AI 智能助手，很高兴为你服务。有什么我可以帮助你的吗？",
    "介绍一下": "我是一个基于先进 AI 技术的智能助手，可以回答问题、提供帮助、进行对话交流等。我支持自然语言理解，能够理解你的意图并给出准确的回复。",
    "诗": "让我为你写一首诗：\n\n春风拂面花自开，\n秋月照人影徘徊。\n山高水长情不尽，\n天涯何处无知己。",
    "量子": "量子计算是一种基于量子力学原理的计算方式。与传统计算机使用比特（0或1）不同，量子计算机使用量子比特（qubit），可以同时处于0和1的叠加态。这使得量子计算机在某些特定问题上具有指数级的计算优势，如因子分解、搜索算法等。",
  };

  let response = "感谢你的消息！这是一个演示模式，配置 API Key 后可以获得完整的 AI 对话体验。\n\n你可以在设置中配置 API Key 来启用真实对话。";

  // 匹配预设回复
  for (const [key, value] of Object.entries(mockResponses)) {
    if (lastMessage.includes(key)) {
      response = value;
      break;
    }
  }

  // 模拟流式输出
  (async () => {
    try {
      const words = response.split("");
      for (const char of words) {
        await writer.write(
          encoder.encode(`data: ${JSON.stringify({ content: char })}\n\n`)
        );
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
      await writer.write(encoder.encode("data: [DONE]\n\n"));
    } finally {
      await writer.close();
    }
  })();

  return new Response(stream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
