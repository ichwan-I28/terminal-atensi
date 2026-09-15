import { NextRequest, NextResponse } from "next/server";
import { chatWithAssistant, type ChatMessage } from "@/lib/terminal/assistant";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const messages: ChatMessage[] = body?.messages ?? [];
  const contextSummary: string | null = body?.contextSummary ?? null;

  if (messages.length === 0) {
    return NextResponse.json({ error: "messages required" }, { status: 400 });
  }

  try {
    const reply = await chatWithAssistant(messages, contextSummary);
    return NextResponse.json({ reply });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 });
  }
}
