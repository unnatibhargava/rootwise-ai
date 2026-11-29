import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Send,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  Complaint,
  CopilotMessage,
  PreventiveAction,
} from '../types/rootwise';
import { askCopilotWithFallback } from '../utils/intelligenceEngine';

interface CopilotViewProps {
  complaints: Complaint[];
  actions: PreventiveAction[];
  messages: CopilotMessage[];
  onUpdateMessages: (msgs: CopilotMessage[]) => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const SUGGESTED_PROMPTS = [
  'Why are water complaints increasing?',
  'Which complaints are most likely to repeat?',
  'What is the biggest recurring problem this month?',
  'Which departments have unresolved root causes?',
  'What preventive action could reduce streetlight complaints?',
  'What patterns exist in the last 90 days?',
  'Which complaint clusters require urgent investigation?',
  'What systemic failures may be affecting students?',
  'Generate a 30-day prevention plan.',
];

function FormattedAnswer({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[#F8FAFC]">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;

        if (line.startsWith('**') && line.endsWith('**')) {
          return (
            <h4 key={idx} className="text-xs font-semibold text-[#38BDF8] pt-2 first:pt-0">
              {line.replace(/\*\*/g, '')}
            </h4>
          );
        }

        if (line.startsWith('- ') || line.startsWith('• ')) {
          const body = line.slice(2);
          return (
            <div key={idx} className="flex items-start gap-2 pl-1 text-xs sm:text-sm text-[#E2E8F0]">
              <span className="text-[#10B981] mt-1">•</span>
              <span>{renderInlineBold(body)}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="text-xs sm:text-sm text-[#E2E8F0]">
            {renderInlineBold(line)}
          </p>
        );
      })}
    </div>
  );
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-[#F8FAFC]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function CopilotView({
  complaints,
  actions,
  messages,
  onUpdateMessages,
  onToast,
}: CopilotViewProps) {
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [lastFallbackReason, setLastFallbackReason] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isTyping) return;

    const userMsg: CopilotMessage = {
      id: `MSG-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    onUpdateMessages(nextHistory);
    setInput('');
    setIsTyping(true);

    const res = await askCopilotWithFallback(trimmed, complaints, actions, nextHistory);
    if (res.source === 'local-fallback') {
      setLastFallbackReason(res.fallbackReason || 'Gemini API unavailable');
    } else {
      setLastFallbackReason(null);
    }

    const assistantMsg: CopilotMessage = {
      id: `MSG-${Date.now() + 1}`,
      role: 'assistant',
      content: res.answer,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      source: res.source,
    };

    onUpdateMessages([...nextHistory, assistantMsg]);
    setIsTyping(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const handleClear = () => {
    onUpdateMessages([]);
    setLastFallbackReason(null);
    onToast('Cleared Copilot conversation history.', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">RootWise Copilot</h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Ask questions about patterns, recurring problems and prevention. Grounded strictly in the active workspace dataset.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172033] hover:bg-slate-800 border border-slate-700 text-xs text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer self-start"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Chat
          </button>
        )}
      </div>

      {lastFallbackReason && (
        <div className="rounded-lg bg-[#172033] border border-amber-500/30 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span>
            Gemini API unavailable ({lastFallbackReason}). Copilot is answering using local evidence-grounded query synthesis.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Prompt Suggestions */}
        <div className="xl:col-span-4 rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
            <Sparkles className="w-4 h-4" />
            Suggested Intelligence Prompts
          </div>
          <div className="space-y-1.5">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isTyping}
                onClick={() => sendQuestion(prompt)}
                className="w-full text-left px-3 py-2 rounded-lg bg-[#0B1120] hover:bg-slate-800/80 border border-slate-800 text-xs text-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#94A3B8] pt-2 border-t border-slate-800">
            Evidence Policy: If the workspace records do not support a conclusion, Copilot explicitly reports insufficient evidence.
          </p>
        </div>

        {/* Right: Chat Workspace */}
        <div className="xl:col-span-8 rounded-xl bg-[#172033] border border-slate-800/90 flex flex-col h-[600px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-3">
                <Bot className="w-10 h-10 text-[#10B981]" />
                <h2 className="text-base font-semibold text-[#F8FAFC]">
                  Ready to interrogate {complaints.length} grievance records
                </h2>
                <p className="text-xs text-[#94A3B8] max-w-md">
                  Select a prompt on the left or ask your own question below to inspect recurrence clusters, departmental root causes, and 30-day prevention strategies.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4 text-[#10B981]" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#F8FAFC]'
                        : 'bg-[#0B1120] border border-slate-800'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="text-sm">{msg.content}</p>
                    ) : (
                      <FormattedAnswer content={msg.content} />
                    )}
                    <div className="mt-2 flex items-center justify-between gap-3 text-[10px] font-mono text-[#94A3B8]">
                      <span>{msg.timestamp}</span>
                      {msg.source && (
                        <span>
                          {msg.source === 'gemini-ai' ? 'Gemini AI' : 'Local Evidence Engine'}
                        </span>
                      )}
                    </div>
                  </div>
                  {msg.role === 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4 text-[#94A3B8]" />
                    </div>
                  )}
                </div>
              ))
            )}

            {isTyping && (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-[#10B981]" />
                </div>
                <div className="rounded-xl bg-[#0B1120] border border-slate-800 px-4 py-3 text-xs text-[#94A3B8]">
                  Cross-referencing grievance clusters and root-cause evidence...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-slate-800 flex items-center gap-3 bg-[#111827]/70 rounded-b-xl"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about recurring complaints, affected wards, or prevention plans..."
              className="flex-1 rounded-lg bg-[#0B1120] border border-slate-700 px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-[#0B1120] font-semibold text-sm transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              Ask
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
