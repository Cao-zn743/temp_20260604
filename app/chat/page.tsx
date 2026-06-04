"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Message {
  role: "user" | "assistant";
  content: string;
  toolCall?: { name: string; args: { a: number; b: number } };
  toolResult?: string;
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export default function ChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // AI 配置
  const [apiKey, setApiKey] = useState("sk-d4bf9de0f483479bb32ae9db205dd64d");
  const [baseUrl, setBaseUrl] = useState("https://api.deepseek.com");
  const [modelName, setModelName] = useState("deepseek-chat");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(4096);
  const [systemPrompt, setSystemPrompt] = useState("你是一个有用的AI助手。");

  // 加载保存的配置和对话
  useEffect(() => {
    const saved = localStorage.getItem("conversations");
    if (saved) {
      try {
        setConversations(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load conversations:", e);
      }
    }
    const savedConfig = localStorage.getItem("aiConfig");
    if (savedConfig) {
      try {
        const config = JSON.parse(savedConfig);
        if (config.apiKey !== undefined) setApiKey(config.apiKey);
        if (config.baseUrl !== undefined) setBaseUrl(config.baseUrl);
        if (config.modelName !== undefined) setModelName(config.modelName);
        if (config.temperature !== undefined) setTemperature(config.temperature);
        if (config.maxTokens !== undefined) setMaxTokens(config.maxTokens);
        if (config.systemPrompt !== undefined) setSystemPrompt(config.systemPrompt);
      } catch (e) {
        console.error("Failed to load AI config:", e);
      }
    }
  }, []);

  // 保存 AI 配置
  const saveConfig = useCallback((config: {
    apiKey: string;
    baseUrl: string;
    modelName: string;
    temperature: number;
    maxTokens: number;
    systemPrompt: string;
  }) => {
    localStorage.setItem("aiConfig", JSON.stringify(config));
  }, []);

  // 保存对话
  const saveConversations = useCallback((convs: Conversation[]) => {
    localStorage.setItem("conversations", JSON.stringify(convs));
  }, []);

  // 滚动到底部
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // 创建新对话
  const createNewChat = useCallback(() => {
    const newConv: Conversation = {
      id: Date.now().toString(),
      title: "新对话",
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setConversations((prev) => [newConv, ...prev]);
    setCurrentConversationId(newConv.id);
    saveConversations([newConv, ...conversations]);
  }, [conversations, saveConversations]);

  // 删除对话
  const deleteConversation = useCallback(
    (id: string) => {
      const updated = conversations.filter((c) => c.id !== id);
      setConversations(updated);
      saveConversations(updated);
      if (currentConversationId === id) {
        setCurrentConversationId(null);
      }
    },
    [conversations, currentConversationId, saveConversations]
  );

  // 检测工具调用
  const detectToolCall = useCallback((msg: string) => {
    const match = msg.match(/计算\s*(\d+)\s*[+加]\s*(\d+)/);
    if (match) {
      return {
        name: "add",
        args: { a: parseInt(match[1]), b: parseInt(match[2]) },
      };
    }
    return null;
  }, []);

  // 执行工具
  const executeTool = useCallback((name: string, args: { [key: string]: number }) => {
    if (name === "add") {
      return args.a + args.b;
    }
    return null;
  }, []);

  // 渲染消息
  const renderMessage = useCallback((message: Message) => {
    return (
      <div key={Date.now() + Math.random()} className={`flex gap-3 mb-6 ${message.role === "user" ? "flex-row-reverse" : ""}`}>
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
            message.role === "user"
              ? "bg-gradient-to-br from-blue-500 to-purple-600"
              : "bg-gray-700"
          }`}
        >
          <span className="text-white font-semibold">
            {message.role === "user" ? "👤" : "AI"}
          </span>
        </div>
        <div
          className={`max-w-[70%] rounded-2xl px-4 py-3 ${
            message.role === "user"
              ? "bg-blue-500/20 rounded-tr-md"
              : "bg-gray-800 rounded-tl-md"
          }`}
        >
          {message.toolCall && (
            <div className="tool-call bg-blue-500/20 border border-blue-500/30 rounded-xl p-3 mb-3">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-blue-500 rounded-lg flex items-center justify-center">
                  <span className="text-white text-sm">🔧</span>
                </div>
                <span className="text-blue-300 text-sm font-medium">工具调用</span>
              </div>
              <div className="text-gray-300 text-sm">
                {message.toolCall.name}({message.toolCall.args.a}, {message.toolCall.args.b})
              </div>
            </div>
          )}
          {message.toolResult && (
            <div className="tool-result bg-green-500/20 border border-green-500/30 rounded-xl p-3 mb-3">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-green-500 rounded-lg flex items-center justify-center">
                  <span className="text-white text-sm">✅</span>
                </div>
                <span className="text-green-300 text-sm font-medium">工具结果</span>
              </div>
              <div className="text-gray-300 text-sm font-mono">{message.toolResult}</div>
            </div>
          )}
          {message.role === "assistant" ? (
            <div className="markdown-body prose prose-invert prose-sm max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>
          ) : (
            <p className="whitespace-pre-wrap">{message.content}</p>
          )}
        </div>
      </div>
    );
  }, []);

  // 发送消息
  const sendMessage = useCallback(async (msg?: string) => {
    const messageToSend = typeof msg === "string" ? msg : message;
    if (typeof messageToSend !== "string" || !messageToSend.trim() || isGenerating) return;

    const toolCall = detectToolCall(messageToSend);

    // 如果没有当前对话，创建新对话
    let conv = conversations.find((c) => c.id === currentConversationId);
    let updatedConvs = [...conversations];

    if (!conv) {
      conv = {
        id: Date.now().toString(),
        title: messageToSend.slice(0, 20),
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      updatedConvs = [conv, ...conversations];
      setConversations(updatedConvs);
      setCurrentConversationId(conv.id);
    }

    // 添加用户消息
    const userMessage: Message = {
      role: "user",
      content: messageToSend,
    };
    conv.messages.push(userMessage);
    conv.updatedAt = Date.now();

    // 如果标题是"新对话"，更新标题
    if (conv.title === "新对话") {
      conv.title = messageToSend.slice(0, 20);
    }

    setConversations([...updatedConvs]);
    saveConversations([...updatedConvs]);
    setMessage("");
    scrollToBottom();

    // 工具调用场景
    if (toolCall) {
      setIsGenerating(true);
      // 添加助手回复（包含工具调用和结果）
      const toolResult = executeTool(toolCall.name, toolCall.args);
      const assistantMessage: Message = {
        role: "assistant",
        content: `${toolCall.args.a} + ${toolCall.args.b} = ${toolResult}`,
        toolCall,
        toolResult: toolResult?.toString() || "",
      };

      conv.messages.push(assistantMessage);
      conv.updatedAt = Date.now();

      setConversations([...updatedConvs]);
      saveConversations([...updatedConvs]);
      setIsGenerating(false);
      scrollToBottom();
      return;
    }

    // 普通消息 - 调用 API
    setIsGenerating(true);
    const requestId = Date.now().toString();

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conv.messages,
          apiKey: apiKey || undefined,
          baseUrl: baseUrl || undefined,
          model: modelName || "deepseek-chat",
          temperature,
          maxTokens,
          systemPrompt: systemPrompt || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader available");

      const decoder = new TextDecoder();
      let assistantContent = "";

      // 添加空的助手消息
      const assistantMessageIndex = conv.messages.length;
      conv.messages.push({
        role: "assistant",
        content: "",
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                assistantContent += parsed.content;
                conv.messages[assistantMessageIndex].content = assistantContent;
                setConversations([...updatedConvs]);
              }
            } catch (e) {
              // 忽略解析错误
            }
          }
        }
      }

      conv.updatedAt = Date.now();
      setConversations([...updatedConvs]);
      saveConversations([...updatedConvs]);
    } catch (error) {
      console.error("Error:", error);
      conv.messages.push({
        role: "assistant",
        content: "抱歉，发生了错误。请检查 API Key 是否正确配置。",
      });
      setConversations([...updatedConvs]);
    } finally {
      setIsGenerating(false);
      scrollToBottom();
    }
  }, [message, isGenerating, conversations, currentConversationId, apiKey, baseUrl, modelName, temperature, maxTokens, systemPrompt, detectToolCall, executeTool, createNewChat, saveConversations, scrollToBottom]);

  // 处理键盘事件
  const handleKeyPress = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    },
    [sendMessage]
  );

  useEffect(() => {
    scrollToBottom();
  }, [conversations, currentConversationId, scrollToBottom]);

  const currentConversation = conversations.find((c) => c.id === currentConversationId);

  return (
    <div className="flex h-screen bg-gray-900 text-white">
      {/* 侧边栏 */}
      {showSidebar && (
        <div className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col">
          <div className="p-4 border-b border-gray-700">
            <button
              onClick={createNewChat}
              className="w-full px-4 py-2.5 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-purple-500/25 transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              新对话
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all ${
                  conv.id === currentConversationId
                    ? "bg-blue-500/20 border border-blue-500/30"
                    : "hover:bg-gray-700/50"
                }`}
                onClick={() => setCurrentConversationId(conv.id)}
              >
                <div className="flex-1 truncate">
                  <div className="text-sm font-medium truncate">{conv.title}</div>
                  <div className="text-xs text-gray-400">
                    {new Date(conv.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteConversation(conv.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 rounded-lg transition-all"
                >
                  <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-gray-700">
            <button
              onClick={() => setShowSettings(true)}
              className="w-full flex items-center gap-2 p-2 hover:bg-gray-700/50 rounded-xl transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="text-sm">设置</span>
            </button>
          </div>
        </div>
      )}

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col">
        {/* 顶部导航 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-800/50 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSidebar(!showSidebar)}
              className="p-2 hover:bg-gray-700 rounded-lg transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">AI</span>
              </div>
              <span className="text-white font-semibold">智能助手</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={createNewChat}
              className="p-2 hover:bg-gray-700 rounded-lg transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
        </div>

        {/* 消息区域 */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {!currentConversation || currentConversation.messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mb-6">
                <span className="text-white text-4xl font-bold">AI</span>
              </div>
              <h2 className="text-white text-2xl font-semibold mb-2">智能助手</h2>
              <p className="text-gray-400 mb-8">开始对话，获取智能帮助</p>
              <div className="grid grid-cols-2 gap-3 max-w-md">
                <button
                  onClick={() => sendMessage("你好，请介绍一下你自己")}
                  className="p-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm text-left transition-all"
                >
                  👋 你好，请介绍一下你自己
                </button>
                <button
                  onClick={() => sendMessage("帮我写一首诗")}
                  className="p-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm text-left transition-all"
                >
                  📝 帮我写一首诗
                </button>
                <button
                  onClick={() => sendMessage("计算 123 + 456")}
                  className="p-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm text-left transition-all"
                >
                  🔢 计算 123 + 456
                </button>
                <button
                  onClick={() => sendMessage("解释一下量子计算")}
                  className="p-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm text-left transition-all"
                >
                  🔬 解释一下量子计算
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto">
              {currentConversation.messages.map((msg, index) => (
                <div key={index}>{renderMessage(msg)}</div>
              ))}
              {isGenerating && (
                <div className="flex gap-3 mb-6">
                  <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center">
                    <span className="text-white font-semibold">AI</span>
                  </div>
                  <div className="bg-gray-800 rounded-2xl rounded-tl-md px-4 py-3">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                      <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></span>
                      <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* 输入区域 */}
        <div className="border-t border-gray-700 bg-gray-800/50 backdrop-blur">
          <div className="max-w-3xl mx-auto p-4">
            <div className="flex items-end gap-3 bg-gray-800 rounded-2xl border border-gray-700 focus-within:border-blue-500 transition-all">
              <textarea
                ref={textareaRef}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="输入消息... (Shift+Enter 换行)"
                className="flex-1 bg-transparent px-4 py-3 resize-none outline-none text-white placeholder-gray-500"
                rows={1}
                style={{ minHeight: "48px", maxHeight: "200px" }}
              />
              <div className="flex items-center justify-end px-4 pb-3">
                <button
                  onClick={() => sendMessage()}
                  disabled={!message.trim() || isGenerating}
                  className={`p-2 rounded-xl transition-all ${
                    message.trim() && !isGenerating
                      ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:shadow-lg hover:shadow-purple-500/25"
                      : "bg-gray-700 text-gray-500 cursor-not-allowed"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-500 text-center mt-2">
              AI 可能会产生不准确的信息，请验证重要信息。
            </p>
          </div>
        </div>
      </div>

      {/* 设置面板 */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-white text-xl font-semibold">AI 配置</h2>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 hover:bg-gray-700 rounded-lg transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-5">
              {/* API Key */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="输入您的 API Key"
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none transition-all"
                />
              </div>

              {/* Base URL */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Base URL
                </label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.deepseek.com"
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none transition-all"
                />
                <p className="text-xs text-gray-500 mt-1">兼容 OpenAI 格式的 API 地址</p>
              </div>

              {/* Model Name */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  模型名称
                </label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="deepseek-chat"
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none transition-all"
                />
              </div>

              {/* Temperature */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  温度 (Temperature): {temperature}
                </label>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-blue-500"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>0 (精确)</span>
                  <span>2 (创意)</span>
                </div>
              </div>

              {/* Max Tokens */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  最大回复 Token
                </label>
                <input
                  type="number"
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value) || 4096)}
                  min="1"
                  max="128000"
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none transition-all"
                />
              </div>

              {/* System Prompt */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  系统提示词
                </label>
                <textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  placeholder="你是一个有用的AI助手。"
                  rows={3}
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none transition-all resize-none"
                />
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    const config = { apiKey, baseUrl, modelName, temperature, maxTokens, systemPrompt };
                    saveConfig(config);
                    setShowSettings(false);
                  }}
                  className="flex-1 px-4 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-medium transition-colors"
                >
                  保存并关闭
                </button>
                <button
                  onClick={() => {
                    setApiKey("sk-d4bf9de0f483479bb32ae9db205dd64d");
                    setBaseUrl("https://api.deepseek.com");
                    setModelName("deepseek-chat");
                    setTemperature(0.7);
                    setMaxTokens(4096);
                    setSystemPrompt("你是一个有用的AI助手。");
                  }}
                  className="px-4 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-xl font-medium transition-colors"
                >
                  重置默认
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
