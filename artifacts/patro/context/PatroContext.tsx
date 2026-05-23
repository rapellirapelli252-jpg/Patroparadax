import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN;
const BASE_URL = DOMAIN ? `https://${DOMAIN}` : "";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

interface PatroContextType {
  conversations: Conversation[];
  currentConversation: Conversation | null;
  isListening: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  lastTranscript: string;
  wakeWordEnabled: boolean;
  language: "en" | "te" | "auto";
  startNewConversation: () => void;
  setCurrentConversation: (conv: Conversation | null) => void;
  addMessage: (role: "user" | "assistant", content: string) => void;
  setIsListening: (v: boolean) => void;
  setIsThinking: (v: boolean) => void;
  setIsSpeaking: (v: boolean) => void;
  setLastTranscript: (v: string) => void;
  setWakeWordEnabled: (v: boolean) => void;
  setLanguage: (v: "en" | "te" | "auto") => void;
  deleteConversation: (id: string) => void;
}

const PatroContext = createContext<PatroContextType | null>(null);

const STORAGE_KEY = "@patro_conversations";

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export function PatroProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversationState] =
    useState<Conversation | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastTranscript, setLastTranscript] = useState("");
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [language, setLanguage] = useState<"en" | "te" | "auto">("auto");

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        setConversations(JSON.parse(stored));
      }
    } catch {}
  };

  const saveConversations = useCallback(async (convs: Conversation[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(convs));
    } catch {}
  }, []);

  const startNewConversation = useCallback(() => {
    const conv: Conversation = {
      id: generateId(),
      title: "New conversation",
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setCurrentConversationState(conv);
  }, []);

  const setCurrentConversation = useCallback(
    (conv: Conversation | null) => {
      setCurrentConversationState(conv);
    },
    []
  );

  /** Tracks which conversation IDs have already been summarized */
  const summarizedRef = useRef<Set<string>>(new Set());

  const updateTitle = useCallback(
    (convId: string, msgs: Message[]) => {
      if (!BASE_URL || summarizedRef.current.has(convId)) return;
      summarizedRef.current.add(convId);
      fetch(`${BASE_URL}/api/patro/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: msgs.map((m) => ({ role: m.role, content: m.content })),
        }),
      })
        .then((r) => r.json())
        .then((data: { title?: string }) => {
          if (!data.title) return;
          const newTitle = data.title;
          setConversations((convs) => {
            const newConvs = convs.map((c) =>
              c.id === convId ? { ...c, title: newTitle } : c
            );
            saveConversations(newConvs);
            return newConvs;
          });
          setCurrentConversationState((prev) =>
            prev?.id === convId ? { ...prev, title: newTitle } : prev
          );
        })
        .catch(() => {
          summarizedRef.current.delete(convId);
        });
    },
    [saveConversations]
  );

  const addMessage = useCallback(
    (role: "user" | "assistant", content: string) => {
      setCurrentConversationState((prev) => {
        if (!prev) return prev;
        const msg: Message = {
          id: generateId(),
          role,
          content,
          timestamp: Date.now(),
        };
        const newMessages = [...prev.messages, msg];
        const updated: Conversation = {
          ...prev,
          messages: newMessages,
          updatedAt: Date.now(),
          title:
            prev.messages.length === 0 && role === "user"
              ? content.slice(0, 50)
              : prev.title,
        };
        setConversations((convs) => {
          const idx = convs.findIndex((c) => c.id === updated.id);
          let newConvs: Conversation[];
          if (idx >= 0) {
            newConvs = convs.map((c) => (c.id === updated.id ? updated : c));
          } else {
            newConvs = [updated, ...convs];
          }
          saveConversations(newConvs);
          return newConvs;
        });

        // Auto-summarize after 2nd assistant reply (4 messages = 2 full exchanges)
        const assistantCount = newMessages.filter((m) => m.role === "assistant").length;
        if (assistantCount === 2) {
          setTimeout(() => updateTitle(updated.id, newMessages), 0);
        }

        return updated;
      });
    },
    [saveConversations, updateTitle]
  );

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((convs) => {
        const newConvs = convs.filter((c) => c.id !== id);
        saveConversations(newConvs);
        return newConvs;
      });
      setCurrentConversationState((prev) =>
        prev?.id === id ? null : prev
      );
    },
    [saveConversations]
  );

  return (
    <PatroContext.Provider
      value={{
        conversations,
        currentConversation,
        isListening,
        isThinking,
        isSpeaking,
        lastTranscript,
        wakeWordEnabled,
        language,
        startNewConversation,
        setCurrentConversation,
        addMessage,
        setIsListening,
        setIsThinking,
        setIsSpeaking,
        setLastTranscript,
        setWakeWordEnabled,
        setLanguage,
        deleteConversation,
      }}
    >
      {children}
    </PatroContext.Provider>
  );
}

export function usePatro() {
  const ctx = useContext(PatroContext);
  if (!ctx) throw new Error("usePatro must be used within PatroProvider");
  return ctx;
}
