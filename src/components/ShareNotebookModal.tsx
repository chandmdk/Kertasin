import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Globe,
  Link2,
  Loader2,
  Lock,
  Mail,
  Pencil,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  buildShareUrl,
  inviteCollaborator,
  isValidEmailAddress,
  normalizeEmail,
  removeCollaborator,
  subscribeNotebookCollaborators,
  updateCollaboratorRole,
  updateNotebookLinkSharing,
} from '../lib/sharingService';
import type { Translations } from '../i18n/translations';
import type {
  CollaborationRecord,
  CollaboratorRole,
  LinkAccessLevel,
  NotebookItem,
} from '../types/notebook';

interface Props {
  open: boolean;
  user: User;
  notebook: NotebookItem;
  t: Translations;
  onClose: () => void;
  onNotice?: (message: string) => void;
}

export const ShareNotebookModal: React.FC<Props> = ({
  open,
  user,
  notebook,
  t,
  onClose,
  onNotice,
}) => {
  const [collaborators, setCollaborators] = useState<CollaborationRecord[]>([]);
  const [loadingCollabs, setLoadingCollabs] = useState(true);

  const [emailInput, setEmailInput] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>('editor');
  const [inviting, setInviting] = useState(false);
  const [emailError, setEmailError] = useState('');

  const [linkAccess, setLinkAccess] = useState<LinkAccessLevel>(notebook.linkAccess || 'off');
  const [shareToken, setShareToken] = useState<string>(notebook.shareToken || '');
  const [updatingLink, setUpdatingLink] = useState(false);
  const [copied, setCopied] = useState(false);

  // Keep local state in sync with live Firestore notebook updates
  useEffect(() => {
    setLinkAccess(notebook.linkAccess || 'off');
    setShareToken(notebook.shareToken || '');
  }, [notebook.linkAccess, notebook.shareToken, notebook.id]);

  // Subscribe to invited collaborators while modal is open
  useEffect(() => {
    if (!open) return;
    setLoadingCollabs(true);
    const unsub = subscribeNotebookCollaborators(
      user.uid,
      notebook.id,
      (items) => {
        setCollaborators(items);
        setLoadingCollabs(false);
      },
      () => {
        setLoadingCollabs(false);
      },
    );
    return () => unsub();
  }, [open, user.uid, notebook.id]);

  if (!open) return null;

  const shareUrl = shareToken ? buildShareUrl(shareToken) : '';

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    const normalized = normalizeEmail(emailInput);
    if (!isValidEmailAddress(normalized)) {
      setEmailError(t.invalidEmailNotice);
      return;
    }
    if (user.email && normalizeEmail(user.email) === normalized) {
      setEmailError(t.cannotInviteSelfNotice);
      return;
    }

    setInviting(true);
    try {
      await inviteCollaborator(user, notebook, normalized, inviteRole);
      setEmailInput('');
      onNotice?.(t.inviteSentNotice);
    } catch {
      setEmailError(t.syncError);
    } finally {
      setInviting(false);
    }
  };

  const handleLinkModeChange = async (nextMode: LinkAccessLevel) => {
    if (updatingLink) return;
    if (nextMode === linkAccess && (nextMode === 'off' || Boolean(shareToken))) return;
    setUpdatingLink(true);
    try {
      const res = await updateNotebookLinkSharing(user, { ...notebook, shareToken, linkAccess }, nextMode);
      setLinkAccess(res.linkAccess);
      setShareToken(res.shareToken);
    } finally {
      setUpdatingLink(false);
    }
  };

  const handleRegenerateLink = async () => {
    if (updatingLink || linkAccess === 'off') return;
    setUpdatingLink(true);
    try {
      const res = await updateNotebookLinkSharing(
        user,
        { ...notebook, shareToken, linkAccess },
        linkAccess,
        { regenerate: true },
      );
      setLinkAccess(res.linkAccess);
      setShareToken(res.shareToken);
      onNotice?.(t.linkRegeneratedNotice);
    } finally {
      setUpdatingLink(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onNotice?.(t.linkCopiedNotice);
    setTimeout(() => setCopied(false), 2000);
  };

  const linkOptions: {
    id: LinkAccessLevel;
    label: string;
    desc: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'off',
      label: t.linkAccessOff,
      desc: t.linkAccessOffDesc,
      icon: <Lock className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'viewer',
      label: t.linkAccessViewer,
      desc: t.linkAccessViewerDesc,
      icon: <Eye className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'editor',
      label: t.linkAccessEditor,
      desc: t.linkAccessEditorDesc,
      icon: <Globe className="w-4 h-4 shrink-0" />,
    },
  ];

  const ownerDisplay = user.displayName || user.email || t.roleOwner;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold truncate">{t.shareModalTitle}</h2>
            <p className="text-xs text-[#6E6A60] dark:text-[#969186] truncate">{notebook.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#666258] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Section 1: Invite by Google Account (Email) */}
          <section className="space-y-3">
            <label
              htmlFor="kertas-invite-email"
              className="block text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4]"
            >
              {t.inviteByEmailLabel}
            </label>

            <form onSubmit={(e) => void handleInviteSubmit(e)} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Mail className="w-4 h-4 text-[#807A70] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="kertas-invite-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  placeholder={t.inviteEmailPlaceholder}
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as CollaboratorRole)}
                  aria-label={t.roleEditor}
                  className="min-h-[44px] px-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-xs font-medium focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
                >
                  <option value="editor">{t.roleEditor}</option>
                  <option value="viewer">{t.roleViewer}</option>
                </select>

                <button
                  type="submit"
                  disabled={inviting || !emailInput.trim()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-92 disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  {inviting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  <span>{t.inviteBtn}</span>
                </button>
              </div>
            </form>

            {emailError && (
              <p className="text-xs text-red-700 dark:text-red-400 font-medium">{emailError}</p>
            )}

            {/* People with access */}
            <div className="pt-1 space-y-2">
              <p className="text-[11px] font-semibold text-[#7A756A] dark:text-[#969186]">
                {t.collaboratorsListTitle}
              </p>

              <div className="divide-y divide-[#EAE6DC] dark:divide-[#2C2A26] border-y border-[#EAE6DC] dark:border-[#2C2A26]">
                {/* Owner Row */}
                <div className="min-h-[48px] py-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={ownerDisplay}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover shrink-0 border border-black/10"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold flex items-center justify-center shrink-0">
                        {ownerDisplay.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{ownerDisplay}</p>
                      {user.email && (
                        <p className="text-[11px] text-[#7A756A] dark:text-[#969186] truncate">
                          {user.email}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-xs text-[#6E6A60] dark:text-[#969186] shrink-0">
                    {t.roleOwner}
                  </span>
                </div>

                {/* Invited Collaborators */}
                {loadingCollabs ? (
                  <div className="py-4 flex items-center justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-[#7A756A]" />
                  </div>
                ) : collaborators.length === 0 ? (
                  <p className="py-3 text-xs text-[#7A756A] dark:text-[#969186]">
                    {t.noCollaboratorsYet}
                  </p>
                ) : (
                  collaborators.map((c) => (
                    <div
                      key={c.id}
                      className="min-h-[48px] py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#E8E3D8] dark:bg-[#2C2A26] text-[#3D3A33] dark:text-[#E5E0D5] text-xs font-semibold flex items-center justify-center shrink-0">
                          {c.inviteeEmail.charAt(0).toUpperCase()}
                        </div>
                        <p className="text-xs font-medium truncate">{c.inviteeEmail}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          value={c.role}
                          onChange={(e) =>
                            void updateCollaboratorRole(c.id, e.target.value as CollaboratorRole)
                          }
                          aria-label={c.inviteeEmail}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-xs font-medium"
                        >
                          <option value="editor">{t.roleEditor}</option>
                          <option value="viewer">{t.roleViewer}</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void removeCollaborator(c.id)}
                          title={t.removeAccess}
                          aria-label={t.removeAccess}
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#757066] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Section 2: Share via Link */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>{t.linkAccessTitle}</span>
              </p>
              {updatingLink && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1F4E46] dark:text-[#52A696]" />}
            </div>

            <div className="space-y-1.5">
              {linkOptions.map((opt) => {
                const active = linkAccess === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={updatingLink}
                    onClick={() => void handleLinkModeChange(opt.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-start gap-3 ${
                      active
                        ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/8 dark:bg-[#52A696]/14'
                        : 'border-[#E6E2D8] dark:border-[#2F2D29] hover:bg-[#F5F2EB] dark:hover:bg-[#252420]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 ${
                        active
                          ? 'text-[#1F4E46] dark:text-[#78C7B8]'
                          : 'text-[#6E6A60] dark:text-[#969186]'
                      }`}
                    >
                      {opt.icon}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-semibold">{opt.label}</span>
                      <span className="block text-[11px] text-[#6E6A60] dark:text-[#969186] mt-0.5 leading-relaxed">
                        {opt.desc}
                      </span>
                    </span>
                    <span
                      className={`mt-1 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        active
                          ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46] dark:bg-[#52A696] text-white dark:text-[#121917]'
                          : 'border-[#C9C3B6] dark:border-[#46433D]'
                      }`}
                    >
                      {active && <Check className="w-2.5 h-2.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Share URL & Copy / Reset Controls */}
            {linkAccess !== 'off' && shareUrl && (
              <div className="pt-1 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] font-mono-num text-[11px] text-[#4D4941] dark:text-[#C4BFB4] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="min-h-[42px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-92 whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.ocrCopied : t.copyLink}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-[#7A756A] dark:text-[#969186]">
                  <span className="inline-flex items-center gap-1">
                    {linkAccess === 'editor' ? (
                      <Pencil className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    <span>{linkAccess === 'editor' ? t.roleEditor : t.roleViewer}</span>
                  </span>
                  <button
                    type="button"
                    disabled={updatingLink}
                    onClick={() => void handleRegenerateLink()}
                    className="inline-flex items-center gap-1 text-[#5A564D] dark:text-[#B5B0A4] hover:text-[#1F4E46] dark:hover:text-[#78C7B8] font-medium py-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t.regenerateLink}</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] text-xs font-semibold hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
