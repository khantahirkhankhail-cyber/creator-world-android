import React, { useState } from 'react';
import { ArrowLeft, Search, Send } from 'lucide-react';
import { Conversation } from '../types';
import { storageService } from '../services/storageService';
import { formatTimeLabel } from '../utils/formatters';

export default function MessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    storageService.getConversations()
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');

  const activeChat = conversations.find((c) => c.id === selectedId) || null;

  const openChat = (id: string) => {
    setSelectedId(id);
    const updated = conversations.map((c) => (c.id === id ? { ...c, unread: 0 } : c));
    setConversations(updated);
    storageService.saveConversations(updated);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat || !draft.trim()) return;

    const now = formatTimeLabel();
    const newMsg = {
      id: `msg-${Date.now()}`,
      sender: 'me' as const,
      text: draft.trim(),
      timestamp: now,
    };

    const updated = conversations.map((c) =>
      c.id === activeChat.id
        ? {
            ...c,
            lastMessage: newMsg.text,
            lastTimestamp: now,
            messages: [...c.messages, newMsg],
          }
        : c
    );

    setConversations(updated);
    storageService.saveConversations(updated);
    setDraft('');
  };

  if (activeChat) {
    return (
      <div className="flex flex-col h-[calc(100vh-5.5rem)] pt-safe">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-rose-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            aria-label="Back to conversations"
            className="p-1.5 rounded-full hover:bg-rose-50 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <img
            src={activeChat.contactAvatar}
            alt={activeChat.contactName}
            className="w-9 h-9 rounded-full object-cover"
          />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate">{activeChat.contactName}</h2>
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              DEMO • Local device only (no backend)
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeChat.messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[80%] ${
                msg.sender === 'me' ? 'ml-auto items-end' : 'mr-auto items-start'
              }`}
            >
              <div
                className={`px-3.5 py-2.5 rounded-2xl text-sm ${
                  msg.sender === 'me'
                    ? 'bg-rose-600 text-white rounded-br-xs'
                    : 'bg-rose-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 rounded-bl-xs'
                }`}
              >
                {msg.text}
              </div>
              <span className="mt-1 text-[10px] text-slate-400">{msg.timestamp}</span>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSend}
          className="p-3 border-t border-rose-100 dark:border-zinc-800 flex items-center gap-2"
        >
          <input
            type="text"
            placeholder="Write a local demo message..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 rounded-full border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-500"
          />
          <button
            type="submit"
            aria-label="Send local message"
            className="p-2.5 rounded-full bg-rose-600 text-white hover:bg-rose-700 transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  const filtered = conversations.filter((c) =>
    c.contactName.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="p-4 pt-safe">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Messages</h1>
        <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
          DEMO / LOCAL ONLY
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
        Local demo chat only. Live messaging across devices is not connected.
      </p>

      <div className="mt-3 relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search conversations..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border border-rose-100 dark:border-zinc-800 bg-rose-50/50 dark:bg-zinc-950 pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-500"
        />
      </div>

      <div className="mt-4 divide-y divide-rose-100/70 dark:divide-zinc-800">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">No conversations match.</p>
        ) : (
          filtered.map((chat) => (
            <button
              key={chat.id}
              type="button"
              onClick={() => openChat(chat.id)}
              className="w-full py-3.5 flex items-center gap-3 text-left hover:bg-rose-50/40 dark:hover:bg-zinc-800/40 rounded-xl px-2 transition"
            >
              <img
                src={chat.contactAvatar}
                alt={chat.contactName}
                className="w-12 h-12 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-sm truncate">{chat.contactName}</p>
                  <span className="text-[11px] text-slate-400 shrink-0">{chat.lastTimestamp}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400 truncate">
                  {chat.lastMessage}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
