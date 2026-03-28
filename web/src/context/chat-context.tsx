import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ChatMsg = {
  role: 'user' | 'assistant';
  content: string;
  citation?: string;
};

type ChatContextValue = {
  messages: ChatMsg[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMsg[]>>;
  input: string;
  setInput: (v: string) => void;
  loading: boolean;
  setLoading: (v: boolean) => void;
  enableMcp: boolean;
  setEnableMcp: (v: boolean) => void;
  useRag: boolean;
  setUseRag: (v: boolean) => void;
};

const ChatContext = createContext<ChatContextValue | null>(null);

const SK_MCP = 'ai_chat_enable_mcp';
const SK_RAG = 'ai_chat_enable_rag';

function readInitialMcpRag(): { enableMcp: boolean; useRag: boolean } {
  const m = sessionStorage.getItem(SK_MCP) === '1';
  const r = sessionStorage.getItem(SK_RAG) === '1';
  /** 地图 MCP 与知识库互斥；若历史里曾同时勾选，只保留知识库 */
  if (m && r) {
    sessionStorage.setItem(SK_MCP, '0');
    return { enableMcp: false, useRag: true };
  }
  return { enableMcp: m, useRag: r };
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [enableMcp, setEnableMcpState] = useState(
    () => readInitialMcpRag().enableMcp,
  );
  const [useRag, setUseRagState] = useState(() => readInitialMcpRag().useRag);

  const setEnableMcp = useCallback((v: boolean) => {
    sessionStorage.setItem(SK_MCP, v ? '1' : '0');
    if (v) {
      sessionStorage.setItem(SK_RAG, '0');
      setUseRagState(false);
    }
    setEnableMcpState(v);
  }, []);

  const setUseRag = useCallback((v: boolean) => {
    sessionStorage.setItem(SK_RAG, v ? '1' : '0');
    if (v) {
      sessionStorage.setItem(SK_MCP, '0');
      setEnableMcpState(false);
    }
    setUseRagState(v);
  }, []);

  const value = useMemo(
    () => ({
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
    }),
    [
      messages,
      input,
      loading,
      enableMcp,
      useRag,
      setEnableMcp,
      setUseRag,
    ],
  );

  return (
    <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
  );
}

export function useChatContext() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChatContext must be used within ChatProvider');
  }
  return ctx;
}
