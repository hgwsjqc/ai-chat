import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useChatContext } from '../context/chat-context';
import { useAuth } from '../context/auth-context';

export function ChatPage() {
  const { token } = useAuth();
  const {
    messages,
    setMessages,
    input,
    setInput,
    loading,
    setLoading,
    enableMcp,
    setEnableMcp,
    useRag,
    setUseRag,
  } = useChatContext();

  const [defaultDocId, setDefaultDocId] = useState<string | null>(null);
  const [ttsLoading, setTtsLoading] = useState<number | null>(null);
  const [ttsPlayingIndex, setTtsPlayingIndex] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);

  const stopTts = useCallback(() => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    window.speechSynthesis.cancel();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setTtsPlayingIndex(null);
    setTtsLoading(null);
  }, []);

  useEffect(() => () => stopTts(), [stopTts]);

  const playMp3AndTrack = useCallback((b64: string, index: number) => {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    objectUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;
    const cleanupUrl = () => {
      if (objectUrlRef.current === url) {
        URL.revokeObjectURL(url);
        objectUrlRef.current = null;
      }
    };
    audio.onended = () => {
      audioRef.current = null;
      cleanupUrl();
      setTtsPlayingIndex(null);
    };
    audio.onerror = () => {
      audioRef.current = null;
      cleanupUrl();
      setTtsPlayingIndex(null);
    };
    void audio.play().then(
      () => setTtsPlayingIndex(index),
      () => {
        cleanupUrl();
        setTtsPlayingIndex(null);
      },
    );
  }, []);

  const speakBrowserTracked = useCallback((text: string, index: number) => {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.onend = () => setTtsPlayingIndex(null);
    u.onerror = () => setTtsPlayingIndex(null);
    window.speechSynthesis.speak(u);
    setTtsPlayingIndex(index);
  }, []);

  const loadPrefs = useCallback(() => {
    if (!token) {
      setDefaultDocId(null);
      return;
    }
    api<{ defaultDocumentId: string | null }>('/api/preferences')
      .then((p) => setDefaultDocId(p.defaultDocumentId))
      .catch(() => setDefaultDocId(null));
  }, [token]);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    if (useRag && !token) {
      alert('使用知识库请先登录');
      return;
    }
    if (useRag && !defaultDocId) {
      alert('请先在「RAG」页上传 txt 并设为默认知识库');
      return;
    }
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setLoading(true);
    try {
      const res = await api<{ reply: string; citations?: string }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          enableMcp,
          useRag,
        }),
      });
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: res.reply,
          citation: res.citations,
        },
      ]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: `错误：${e instanceof Error ? e.message : String(e)}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleTts = async (text: string, index: number) => {
    const plain = text.replace(/[*_`]/g, '');

    if (ttsPlayingIndex === index) {
      stopTts();
      return;
    }
    if (ttsLoading === index) {
      stopTts();
      return;
    }

    stopTts();

    const ac = new AbortController();
    ttsAbortRef.current = ac;
    setTtsLoading(index);

    try {
      const res = await api<{
        audioBase64: string | null;
        mimeType: string;
        fallback: boolean;
      }>('/api/tts', {
        method: 'POST',
        body: JSON.stringify({ text: plain.slice(0, 4000) }),
        signal: ac.signal,
      });
      if (ac.signal.aborted) return;
      setTtsLoading(null);
      if (res.fallback || !res.audioBase64) {
        speakBrowserTracked(plain, index);
      } else {
        playMp3AndTrack(res.audioBase64, index);
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      if (ac.signal.aborted) return;
      setTtsLoading(null);
      speakBrowserTracked(plain, index);
    }
  };

  const ragDisabled = !token || !defaultDocId;

  const ttsButtonLabel = (i: number) => {
    if (ttsPlayingIndex === i) return '停止朗读';
    if (ttsLoading === i) return '加载语音中';
    return '朗读本条回复';
  };

  return (
    <div className="flex min-h-[calc(100vh-120px)] min-h-[420px] flex-col">
      <div className="mb-2 flex-1 overflow-y-auto pb-2">
        {messages.length === 0 && (
          <p className="text-sm leading-relaxed text-muted">
            输入消息后发送。「地图 MCP」与「知识库」
            <strong className="text-foreground">二选一</strong>
            ，可都关闭以普通对话。知识库需登录并在 RAG 页设置默认文档。切换页面后对话会保留。
          </p>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`relative mb-3 max-w-[92%] rounded-xl border border-border px-4 py-3 ${
              msg.role === 'user'
                ? 'ml-auto border-border bg-bubble-user'
                : 'mr-auto bg-surface'
            }`}
          >
            <div className="whitespace-pre-wrap break-words leading-relaxed text-foreground">
              {msg.content}
            </div>
            {msg.role === 'assistant' && msg.citation && (
              <div className="mt-2 text-xs text-muted">{msg.citation}</div>
            )}
            {msg.role === 'assistant' && (
              <div className="mt-2 flex justify-start">
                <button
                  type="button"
                  className="cursor-pointer rounded-lg border border-border px-2 py-0.5 text-base text-foreground hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={ttsButtonLabel(i)}
                  title={ttsButtonLabel(i)}
                  onClick={() => toggleTts(msg.content, i)}
                >
                  {ttsLoading === i && ttsPlayingIndex !== i
                    ? '…'
                    : ttsPlayingIndex === i
                      ? '⏹'
                      : '🔊'}
                </button>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="mb-3 mr-auto max-w-[92%] rounded-xl border border-border bg-surface px-4 py-3 text-foreground">
            思考中…
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="border-t border-border pt-3">
        <textarea
          className="w-full resize-y rounded-[10px] border border-border bg-input px-3 py-3 font-inherit text-foreground placeholder:text-muted"
          rows={3}
          value={input}
          placeholder="输入消息…"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <label className="flex cursor-pointer items-center gap-1.5 text-sm text-muted">
            <input
              type="checkbox"
              checked={enableMcp}
              onChange={(e) => setEnableMcp(e.target.checked)}
            />
            <span>地图 MCP</span>
          </label>
          <label
            className={`flex items-center gap-1.5 text-sm ${
              ragDisabled
                ? 'cursor-not-allowed opacity-45'
                : 'cursor-pointer text-muted'
            }`}
            title={
              ragDisabled
                ? !token
                  ? '请先登录'
                  : '请先在 RAG 页上传并设置默认 txt'
                : '使用默认知识库检索（Milvus）'
            }
          >
            <input
              type="checkbox"
              checked={useRag && !ragDisabled}
              disabled={ragDisabled}
              onChange={(e) => setUseRag(e.target.checked)}
            />
            <span>知识库 (RAG)</span>
          </label>
          <button
            type="button"
            className="ml-auto cursor-pointer rounded-lg border-0 bg-accent px-5 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={loading}
            onClick={send}
          >
            发送
          </button>
        </div>
      </div>
    </div>
  );
}
