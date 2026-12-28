'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  X,
  Send,
  RotateCcw,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import AnnieMessageText from './AnnieMessageText';
import { useTypewriterPlaceholder } from './useTypewriterPlaceholder';
import styles from './AnnieAssistant.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

interface PendingActionChangeRow {
  field: string;
  before?: string;
  after: string;
}

interface PendingAction {
  actionId: string;
  toolName: string;
  tier: 1 | 2;
  requiresPin: boolean;
  title: string;
  summary: string;
  warning?: string;
  changes: PendingActionChangeRow[];
  expiresAt: string;
  status?: 'pending' | 'confirmed' | 'rejected';
  statusMessage?: string;
}

interface AdminChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  pendingActions?: PendingAction[];
}

const COPY = {
  en: {
    displayName: 'Annie',
    badge: 'Admin Assistant',
    welcome:
      "Hello! I'm **Annie (Admin Ops)** 🛡️ Ask me to analyze statistics, inspect ArmSoft sync & backups, manage products/discounts/categories/collections, or draft trilingual (EN/RU/ARM) blogs & descriptions. Every write action requires your explicit confirmation — and high-risk actions require your Action PIN.",
    typingPrompts: [
      'Summarize last 7d analytics',
      'Show low-stock products',
      'Check ArmSoft sync & backups',
      'Draft a trilingual blog post',
    ],
    starters: [
      'Summarize last 7d website analytics',
      'Show low-stock & out-of-stock products',
      'Check ArmSoft status & recent backups',
      'Draft a trilingual blog post about perfumes',
    ],
    tier1Label: 'Tier 1 · Confirm Write',
    tier2Label: 'Tier 2 · PIN Required',
    confirmBtn: 'Confirm & Execute',
    cancelBtn: 'Cancel',
    workingBtn: 'Executing...',
    executedLabel: 'Executed successfully',
    canceledLabel: 'Action canceled',
    pinLabelCustom: 'Enter Admin Action PIN to authorize:',
    pinLabelPassword: 'Enter your Admin Password to authorize:',
    pinPlaceholder: '••••••••',
    pinRequiredErr: 'Please enter your authorization PIN/password first.',
    resetTitle: 'Clear chat',
    errorMsg: 'Could not reach Admin Annie right now. Please try again.',
  },
  ru: {
    displayName: 'Annie',
    badge: 'Ассистент',
    welcome:
      'Привет! Я **Энни (Admin Ops)** 🛡️ Могу проанализировать статистику, проверить ArmSoft и резервные копии, управлять товарами, скидками, категориями, коллекциями и писать тексты на EN/RU/ARM. Все изменения требуют вашего подтверждения, а критические действия — ввода PIN-кода.',
    typingPrompts: [
      'Сводка аналитики за 7 дней',
      'Товары с низким остатком',
      'Статус ArmSoft и бэкапов',
      'Черновик блога на EN/RU/ARM',
    ],
    starters: [
      'Сводка аналитики за последние 7 дней',
      'Товары с низким и нулевым остатком',
      'Статус ArmSoft и список бэкапов',
      'Черновик статьи блога на EN/RU/ARM',
    ],
    tier1Label: 'Уровень 1 · Подтверждение',
    tier2Label: 'Уровень 2 · Требуется PIN',
    confirmBtn: 'Подтвердить и выполнить',
    cancelBtn: 'Отмена',
    workingBtn: 'Выполнение...',
    executedLabel: 'Успешно выполнено',
    canceledLabel: 'Действие отменено',
    pinLabelCustom: 'Введите PIN-код администратора для подтверждения:',
    pinLabelPassword: 'Введите пароль администратора для подтверждения:',
    pinPlaceholder: '••••••••',
    pinRequiredErr: 'Пожалуйста, введите PIN-код или пароль для подтверждения.',
    resetTitle: 'Очистить чат',
    errorMsg: 'Не удалось связаться с Admin Annie. Попробуйте ещё раз.',
  },
  arm: {
    displayName: 'Անի',
    badge: 'Խորհրդատու',
    welcome:
      'Բարև Ձեզ։ Ես **Անին (Admin Ops)** եմ 🛡️ Կարող եմ վերլուծել վիճակագրությունը, ստուգել ArmSoft համաժամեցումն ու պահուստային պատճենները, կառավարել ապրանքները, զեղչերը, կատեգորիաները, հավաքածուները և գրել եռալեզու (EN/RU/ARM) նկարագրություններ ու բլոգեր։ Ցանկացած փոփոխություն կատարվում է միայն ձեր հաստատումից հետո, իսկ բարձր ռիսկի գործողությունների համար պահանջվում է գաղտնաբառ/PIN։',
    typingPrompts: [
      'Վերջին 7 օրվա վիճակագրությունը',
      'Ո՞ր ապրանքներն են վերջանում',
      'Ստուգիր ArmSoft-ը և բեքափները',
      'Պատրաստիր եռալեզու բլոգ',
    ],
    starters: [
      'Ամփոփել վերջին 7 օրվա վիճակագրությունը',
      'Ցույց տալ վերջացող և սպառված ապրանքները',
      'Ստուգել ArmSoft-ի և բեքափների վիճակը',
      'Պատրաստել եռալեզու բլոգի սևագիր',
    ],
    tier1Label: 'Մակարդակ 1 · Հաստատում',
    tier2Label: 'Մակարդակ 2 · Պահանջվում է PIN',
    confirmBtn: 'Հաստատել և կատարել',
    cancelBtn: 'Չեղարկել',
    workingBtn: 'Կատարվում է...',
    executedLabel: 'Հաջողությամբ կատարվեց',
    canceledLabel: 'Գործողությունը չեղարկվեց',
    pinLabelCustom: 'Մուտքագրեք Admin PIN-ը հաստատելու համար․',
    pinLabelPassword: 'Մուտքագրեք Admin գաղտնաբառը հաստատելու համար․',
    pinPlaceholder: '••••••••',
    pinRequiredErr: 'Խնդրում ենք մուտքագրել PIN-ը կամ գաղտնաբառը։',
    resetTitle: 'Մաքրել չատը',
    errorMsg: 'Չհաջողվեց կապվել Admin Անիի հետ։ Փորձեք կրկին։',
  },
} as const;

export default function AdminAnnie({
  onActionExecuted,
}: {
  onActionExecuted?: (summary: string) => void;
}) {
  const { lang } = useLanguage();
  const { isAuthenticated, userRole } = useAuth();

  const safeLang: 'en' | 'ru' | 'arm' =
    lang === 'en' || lang === 'ru' || lang === 'arm' ? lang : 'arm';
  const t = COPY[safeLang];

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<AdminChatMessage[]>([]);
  const [pinMode, setPinMode] = useState<'custom_pin' | 'admin_password' | 'not_configured'>(
    'admin_password',
  );
  const [pinByAction, setPinByAction] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [errorByAction, setErrorByAction] = useState<Record<string, string>>({});

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const animatedPlaceholder = useTypewriterPlaceholder(
    t.typingPrompts,
    isOpen && !input && !isLoading,
  );

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [input]);

  useEffect(() => {
    if (!isOpen || !isAuthenticated || userRole !== 'ADMIN') return;
    fetch(`${API_URL}/api/ai/admin/status`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.pinMode) setPinMode(data.pinMode);
      })
      .catch(() => {});
  }, [isOpen, isAuthenticated, userRole]);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const isSmallScreen = typeof window !== 'undefined' && window.innerWidth <= 640;
    const prevOverflow = document.body.style.overflow;
    if (isSmallScreen) {
      document.body.style.overflow = 'hidden';
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    const focusTimer = !isSmallScreen ? setTimeout(() => inputRef.current?.focus(), 120) : null;
    return () => {
      if (isSmallScreen) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener('keydown', handleEsc);
      if (focusTimer) clearTimeout(focusTimer);
    };
  }, [isOpen]);

  if (!isAuthenticated || userRole !== 'ADMIN') {
    return null;
  }

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: AdminChatMessage = {
      id: `au-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const historyPayload = messages.slice(-14).map((m) => ({
      role: m.role,
      text: m.text.slice(0, 2200),
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/ai/admin/chat`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          lang: safeLang,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'REQUEST_FAILED');
      }

      if (data?.pinMode) {
        setPinMode(data.pinMode);
      }

      const pendingList: PendingAction[] = Array.isArray(data.pendingActions)
        ? data.pendingActions.map((act: PendingAction) => ({
            ...act,
            status: 'pending',
          }))
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `aa-${Date.now()}`,
          role: 'assistant',
          text: data.reply || t.errorMsg,
          pendingActions: pendingList,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `aerr-${Date.now()}`,
          role: 'assistant',
          text: err?.message && err.message !== 'REQUEST_FAILED' ? err.message : t.errorMsg,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmDecision = async (
    action: PendingAction,
    decision: 'confirm' | 'reject',
  ) => {
    if (busyActionId) return;

    const enteredPin = (pinByAction[action.actionId] || '').trim();
    if (decision === 'confirm' && action.requiresPin && !enteredPin) {
      setErrorByAction((prev) => ({
        ...prev,
        [action.actionId]: t.pinRequiredErr,
      }));
      return;
    }

    setBusyActionId(action.actionId);
    setErrorByAction((prev) => {
      const copy = { ...prev };
      delete copy[action.actionId];
      return copy;
    });

    try {
      const res = await fetch(`${API_URL}/api/ai/admin/confirm`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionId: action.actionId,
          decision,
          ...(decision === 'confirm' && action.requiresPin ? { pin: enteredPin } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg = Array.isArray(data?.message)
          ? data.message.join(', ')
          : data?.message || 'Confirmation failed.';
        setErrorByAction((prev) => ({
          ...prev,
          [action.actionId]: errMsg,
        }));
        return;
      }

      // Clear sensitive PIN input immediately after submission
      setPinByAction((prev) => {
        const copy = { ...prev };
        delete copy[action.actionId];
        return copy;
      });

      const nextStatus = decision === 'confirm' ? 'confirmed' : 'rejected';
      setMessages((prev) =>
        prev.map((msg) => ({
          ...msg,
          pendingActions: msg.pendingActions?.map((p) =>
            p.actionId === action.actionId
              ? {
                  ...p,
                  status: nextStatus,
                  statusMessage:
                    decision === 'confirm'
                      ? data?.result?.message || t.executedLabel
                      : t.canceledLabel,
                }
              : p,
          ),
        })),
      );

      if (decision === 'confirm') {
        onActionExecuted?.(action.title || action.summary);
      }
    } catch {
      setErrorByAction((prev) => ({
        ...prev,
        [action.actionId]: t.errorMsg,
      }));
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <>
      <AnimatePresence>
        {!isOpen && (
          <motion.div
            key="admin-annie-launcher"
            className={styles.launcherAnchor}
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 12 }}
            transition={{ duration: 0.24 }}
          >
            <div className={styles.orbWrap}>
              <span className={styles.orbHalo} aria-hidden="true" />
              <span className={`${styles.onlineDot} ${styles.adminDot}`} aria-hidden="true" />
              <button
                type="button"
                className={styles.circleLauncher}
                onClick={() => setIsOpen(true)}
                aria-label="Open Admin Annie assistant"
                title={`${t.displayName} · Admin Ops`}
              >
                <span className={styles.orbPlasma} aria-hidden="true" />
                <span className={styles.orbPlasmaWave} aria-hidden="true" />
                <span className={styles.orbCore} aria-hidden="true" />
                <span className={styles.orbForeground}>
                  <ShieldCheck size={20} className={styles.orbIcon} />
                  <span className={styles.launcherNameTag}>{t.displayName}</span>
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="admin-annie-backdrop"
            className={styles.mobileBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsOpen(false)}
          />
        )}
        {isOpen && (
          <motion.section
            key="admin-annie-window"
            className={`${styles.chatWindow} ${styles.adminWindow}`}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label="Annie Admin Operations Assistant"
          >
            <div className={styles.sheetHandle} aria-hidden="true" />
            <div className={styles.header}>
              <div className={styles.headerIdentity}>
                <span className={styles.avatarCircle}>
                  <ShieldCheck size={20} />
                </span>
                <div className={styles.headerText}>
                  <div className={styles.headerTitleRow}>
                    <span className={styles.agentName}>{t.displayName}</span>
                    <span className={styles.modeBadge}>{t.badge}</span>
                  </div>
                </div>
              </div>

              <div className={styles.headerActions}>
                {messages.length > 0 && (
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => setMessages([])}
                    title={t.resetTitle}
                    aria-label={t.resetTitle}
                  >
                    <RotateCcw size={15} />
                  </button>
                )}
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => setIsOpen(false)}
                  aria-label="Close Admin Annie"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className={styles.messages}>
              <div className={`${styles.msgRow} ${styles.msgRowAssistant}`}>
                <div className={`${styles.bubble} ${styles.bubbleAssistant}`}>
                  <AnnieMessageText text={t.welcome} />
                </div>

                {messages.length === 0 && (
                  <div className={styles.starterSection}>
                    {t.starters.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className={styles.starterChip}
                        onClick={() => sendMessage(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`${styles.msgRow} ${
                    msg.role === 'user' ? styles.msgRowUser : styles.msgRowAssistant
                  }`}
                >
                  <div
                    className={`${styles.bubble} ${
                      msg.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant
                    }`}
                  >
                    <AnnieMessageText text={msg.text} />
                  </div>

                  {msg.pendingActions &&
                    msg.pendingActions.map((act) => {
                      const isTier2 = act.tier === 2 || act.requiresPin;
                      const isBusy = busyActionId === act.actionId;
                      const actErr = errorByAction[act.actionId];

                      return (
                        <div
                          key={act.actionId}
                          className={`${styles.confirmCard} ${
                            isTier2 ? styles.confirmCardTier2 : ''
                          }`}
                        >
                          <div className={styles.confirmHeader}>
                            <span
                              className={`${styles.tierBadge} ${
                                isTier2 ? styles.tierBadge2 : styles.tierBadge1
                              }`}
                            >
                              {isTier2 ? <Lock size={11} /> : <Sparkles size={11} />}
                              {isTier2 ? t.tier2Label : t.tier1Label}
                            </span>
                          </div>

                          <div className={styles.confirmTitle}>{act.title}</div>
                          <div className={styles.confirmSummary}>{act.summary}</div>

                          {act.warning && (
                            <div className={styles.confirmWarning}>
                              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                              <span>{act.warning}</span>
                            </div>
                          )}

                          {act.changes && act.changes.length > 0 && (
                            <div className={styles.diffTable}>
                              {act.changes.map((row, i) => (
                                <div key={i} className={styles.diffRow}>
                                  <span className={styles.diffField}>{row.field}</span>
                                  <span className={styles.diffValues}>
                                    {row.before && (
                                      <span className={styles.diffBefore}>{row.before}</span>
                                    )}
                                    <span className={styles.diffAfter}>{row.after}</span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {act.status === 'confirmed' ? (
                            <div
                              className={`${styles.confirmResolvedBadge} ${styles.confirmResolvedOk}`}
                            >
                              <CheckCircle2 size={15} />
                              <span>{act.statusMessage || t.executedLabel}</span>
                            </div>
                          ) : act.status === 'rejected' ? (
                            <div
                              className={`${styles.confirmResolvedBadge} ${styles.confirmResolvedRejected}`}
                            >
                              <XCircle size={15} />
                              <span>{t.canceledLabel}</span>
                            </div>
                          ) : (
                            <>
                              {isTier2 && (
                                <div className={styles.pinFieldWrap}>
                                  <label
                                    htmlFor={`pin-${act.actionId}`}
                                    className={styles.pinLabel}
                                  >
                                    <Lock size={12} />
                                    <span>
                                      {pinMode === 'custom_pin'
                                        ? t.pinLabelCustom
                                        : t.pinLabelPassword}
                                    </span>
                                  </label>
                                  <input
                                    id={`pin-${act.actionId}`}
                                    type="password"
                                    autoComplete="off"
                                    className={styles.pinInput}
                                    value={pinByAction[act.actionId] || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setPinByAction((prev) => ({
                                        ...prev,
                                        [act.actionId]: val,
                                      }));
                                    }}
                                    placeholder={t.pinPlaceholder}
                                    disabled={isBusy}
                                  />
                                </div>
                              )}

                              {actErr && <div className={styles.confirmError}>{actErr}</div>}

                              <div className={styles.confirmBtnRow}>
                                <button
                                  type="button"
                                  className={`${styles.confirmExecuteBtn} ${
                                    isTier2 ? styles.confirmExecuteBtnDanger : ''
                                  }`}
                                  disabled={isBusy}
                                  onClick={() => handleConfirmDecision(act, 'confirm')}
                                >
                                  <CheckCircle2 size={14} />
                                  <span>{isBusy ? t.workingBtn : t.confirmBtn}</span>
                                </button>
                                <button
                                  type="button"
                                  className={styles.confirmCancelBtn}
                                  disabled={isBusy}
                                  onClick={() => handleConfirmDecision(act, 'reject')}
                                >
                                  <XCircle size={14} />
                                  <span>{t.cancelBtn}</span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                </div>
              ))}

              {isLoading && (
                <div className={`${styles.msgRow} ${styles.msgRowAssistant}`}>
                  <div className={styles.typingDots} aria-label="Annie is working">
                    <span className={styles.typingDot} />
                    <span className={styles.typingDot} />
                    <span className={styles.typingDot} />
                  </div>
                </div>
              )}

              <div ref={listEndRef} />
            </div>

            <form
              className={styles.composer}
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
            >
              <div className={styles.composerFieldWrap}>
                <textarea
                  ref={inputRef}
                  rows={1}
                  enterKeyHint="send"
                  className={styles.composerInput}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(input);
                    }
                  }}
                  aria-label={t.typingPrompts[0]}
                  maxLength={2000}
                  disabled={isLoading}
                />
                {!input && !isLoading && (
                  <div className={styles.typewriterOverlay} aria-hidden="true">
                    <span className={styles.typewriterText}>
                      {animatedPlaceholder}
                      <span className={styles.typewriterCaret} />
                    </span>
                  </div>
                )}
              </div>
              <button
                type="submit"
                className={styles.sendBtn}
                disabled={isLoading || !input.trim()}
                aria-label="Send message"
              >
                <Send size={16} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
