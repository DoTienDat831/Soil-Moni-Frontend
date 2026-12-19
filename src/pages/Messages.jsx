import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCheck, MessageSquare, Search, Send, ShieldCheck } from "lucide-react";
import { Avatar, Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import {
  getConversation,
  getOrgContacts,
  notifyMessagesUpdated,
  sendDirectMessage,
} from "../services/messages";
import "../styles/messages.css";

function initialsOf(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatShortTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function Messages() {
  const { t, tx } = useLanguage();
  const [contacts, setContacts] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useState("");
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  let currentUser = null;
  try {
    currentUser = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
  } catch {
    /* ignore */
  }

  const loadContacts = useCallback(async (silent = false) => {
    if (!silent) setLoadingContacts(true);
    try {
      const list = await getOrgContacts();
      setContacts(list);
      setSelectedUserId((prev) => {
        if (prev && list.some((c) => c.userId === prev)) return prev;
        return list[0]?.userId ?? null;
      });
    } catch (err) {
      if (!silent) setError(err.message || tx("Không thể tải danh sách thành viên tổ chức.", "Could not load organization members."));
    } finally {
      if (!silent) setLoadingContacts(false);
    }
  }, [tx]);

  const loadThread = useCallback(async (peerId, silent = false) => {
    if (!peerId) {
      setMessages([]);
      return;
    }
    if (!silent) setLoadingThread(true);
    try {
      const rows = await getConversation(peerId);
      setMessages(rows);
      notifyMessagesUpdated();
      setContacts((prev) => prev.map((c) => (c.userId === peerId ? { ...c, unreadCount: 0 } : c)));
    } catch (err) {
      if (!silent) setError(err.message || tx("Không thể tải hội thoại.", "Could not load conversation."));
    } finally {
      if (!silent) setLoadingThread(false);
    }
  }, [tx]);

  useEffect(() => {
    void loadContacts(false);
  }, [loadContacts]);

  useEffect(() => {
    if (selectedUserId) {
      void loadThread(selectedUserId, false);
    }
  }, [selectedUserId, loadThread]);

  // Poll every 5s for live updates
  useEffect(() => {
    const timer = setInterval(() => {
      void loadContacts(true);
      if (selectedUserId) {
        void loadThread(selectedUserId, true);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [loadContacts, loadThread, selectedUserId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedUserId]);

  const visibleContacts = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) =>
      `${c.fullName || ""} ${c.username || ""} ${c.email || ""}`.toLowerCase().includes(q)
    );
  }, [contacts, filter]);

  const selectedContact = useMemo(
    () => contacts.find((c) => c.userId === selectedUserId) || null,
    [contacts, selectedUserId]
  );

  async function handleSend(event) {
    event.preventDefault();
    if (!selectedContact || !draft.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const sent = await sendDirectMessage(selectedContact.userId, draft.trim());
      setDraft("");
      setMessages((prev) => [...prev, sent]);
      setContacts((prev) =>
        prev.map((c) =>
          c.userId === selectedContact.userId
            ? { ...c, lastMessage: sent.content, lastMessageAt: sent.createdAt }
            : c
        )
      );
      notifyMessagesUpdated();
    } catch (err) {
      setError(err.message || tx("Không thể gửi tin nhắn.", "Could not send message."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="msg-page">
      <Intro
        right={`${contacts.length} ${tx("thành viên đã duyệt", "approved members")}`}
      />

      {error && (
        <div className="garden-api-error" role="alert">
          {error}
        </div>
      )}

      <section className="panel msg-shell">
        <aside className="msg-sidebar">
          <div className="msg-sidebar-head">
            <div className="msg-sidebar-title">
              <h3>{tx("Thành viên trong tổ chức", "Organization members")}</h3>
              <span className="msg-count-pill">
                <ShieldCheck size={12} /> {contacts.length}
              </span>
            </div>
            <label className="msg-search-box">
              <Search size={14} />
              <input
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={tx("Lọc thành viên...", "Filter members...")}
              />
            </label>
          </div>

          <div className="msg-contact-list">
            {loadingContacts ? (
              <div className="msg-empty">{t("common.loading")}</div>
            ) : visibleContacts.length === 0 ? (
              <div className="msg-empty">
                {tx("Chưa có thành viên nào được duyệt trong tổ chức.", "No approved members in your organization yet.")}
              </div>
            ) : (
              visibleContacts.map((c) => {
                const label = c.fullName || c.username;
                const active = c.userId === selectedUserId;
                return (
                  <button
                    key={c.userId}
                    type="button"
                    className={`msg-contact-item ${active ? "is-active" : ""}`}
                    onClick={() => {
                      setError("");
                      setSelectedUserId(c.userId);
                    }}
                  >
                    <Avatar initials={initialsOf(label)} />
                    <div className="msg-contact-meta">
                      <div className="msg-contact-top">
                        <span className="msg-contact-name">{label}</span>
                        {c.lastMessageAt && (
                          <span className="msg-contact-time">{formatShortTime(c.lastMessageAt)}</span>
                        )}
                      </div>
                      <div className="msg-contact-sub">
                        <span className="msg-contact-preview">
                          {c.lastMessage || `@${c.username}`}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="msg-unread-badge">
                            {c.unreadCount > 99 ? "99+" : c.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <div className="msg-thread">
          {selectedContact ? (
            <>
              <header className="msg-thread-head">
                <div className="msg-thread-peer">
                  <Avatar initials={initialsOf(selectedContact.fullName || selectedContact.username)} />
                  <div>
                    <h3>{selectedContact.fullName || selectedContact.username}</h3>
                    <span>
                      @{selectedContact.username}
                      {selectedContact.organizationName ? ` · ${selectedContact.organizationName}` : ""}
                    </span>
                  </div>
                </div>
                <span className="msg-approved-badge">
                  <ShieldCheck size={13} /> {tx("Đã duyệt", "Approved")}
                </span>
              </header>

              <div className="msg-body">
                {loadingThread ? (
                  <div className="msg-empty">{t("common.loading")}</div>
                ) : messages.length === 0 ? (
                  <div className="msg-empty">
                    <MessageSquare size={26} />
                    <span>
                      {tx(
                        `Bắt đầu cuộc trò chuyện với ${selectedContact.fullName || selectedContact.username}.`,
                        `Start a conversation with ${selectedContact.fullName || selectedContact.username}.`
                      )}
                    </span>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine =
                      currentUser &&
                      (m.senderId === currentUser.id || m.senderUsername === currentUser.username);
                    return (
                      <div key={m.messageId} className={`msg-bubble-row ${isMine ? "is-mine" : "is-peer"}`}>
                        <div className="msg-bubble">{m.content}</div>
                        <span className="msg-bubble-time">
                          {formatShortTime(m.createdAt)}
                          {isMine && m.read && <CheckCheck size={12} />}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form className="msg-composer" onSubmit={handleSend}>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={tx("Nhập tin nhắn...", "Type a message...")}
                  maxLength={2000}
                  disabled={sending}
                />
                <button type="submit" className="msg-send-btn" disabled={sending || !draft.trim()}>
                  <Send size={14} /> {tx("Gửi", "Send")}
                </button>
              </form>
            </>
          ) : (
            <div className="msg-empty">
              <MessageSquare size={28} />
              <span>{tx("Chọn một thành viên đã duyệt để bắt đầu nhắn tin.", "Select an approved member to start messaging.")}</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
