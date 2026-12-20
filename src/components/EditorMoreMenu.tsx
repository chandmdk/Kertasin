import React, { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  CopyPlus,
  Eraser,
  FileSpreadsheet,
  FileX2,
  Info,
  LayoutGrid,
  ListTree,
  LogIn,
  Moon,
  Pencil,
  RotateCw,
  Search,
  SlidersHorizontal,
  StickyNote,
  Sun,
  Trash2,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { PageRotation, ScrollDirection, ThemeMode } from '../types/notebook';

interface Props {
  open: boolean;
  notebookTitle: string;
  currentPageNumber: number;
  totalPages: number;
  isBookmarked: boolean;
  hasOutlineTitle: boolean;
  currentRotation: PageRotation;
  canDeletePage: boolean;
  hasCopiedPage: boolean;
  readOnly: boolean;
  canEdit?: boolean;
  canRename?: boolean;
  alignObjects: boolean;
  showStickyNotes: boolean;
  scrollDirection: ScrollDirection;
  theme: ThemeMode;
  t: Translations;
  onClose: () => void;
  onOpenSearch: () => void;
  onToggleReadOnly: () => void;
  onOpenDocumentInfo: () => void;
  onOpenRename: () => void;
  onToggleBookmark: () => void;
  onCopyPage: () => void;
  onPastePage: () => void;
  onDuplicatePage: () => void;
  onRotatePage: (rotation: PageRotation) => void;
  onOpenOutlineModal: () => void;
  onOpenChangeTemplate: () => void;
  onOpenGoToPage: () => void;
  onOpenDeleteSpecific: () => void;
  onOpenClearPage: () => void;
  onOpenMoveToTrash: () => void;
  onToggleAlignObjects: () => void;
  onToggleShowStickyNotes: () => void;
  onChangeScrollDirection: (dir: ScrollDirection) => void;
  onOpenToolbarCustomization: () => void;
  onToggleTheme: () => void;
}

const MenuSwitch: React.FC<{ checked: boolean }> = ({ checked }) => (
  <span
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
      checked ? 'bg-[#1F4E46] dark:bg-[#52A696]' : 'bg-[#D6D1C6] dark:bg-[#3A3833]'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-5.5' : 'translate-x-0.5'
      }`}
    />
  </span>
);

export const EditorMoreMenu: React.FC<Props> = ({
  open,
  notebookTitle,
  currentPageNumber,
  totalPages,
  isBookmarked,
  hasOutlineTitle,
  currentRotation,
  canDeletePage,
  hasCopiedPage,
  readOnly,
  canEdit = true,
  canRename = true,
  alignObjects,
  showStickyNotes,
  scrollDirection,
  theme,
  t,
  onClose,
  onOpenSearch,
  onToggleReadOnly,
  onOpenDocumentInfo,
  onOpenRename,
  onToggleBookmark,
  onCopyPage,
  onPastePage,
  onDuplicatePage,
  onRotatePage,
  onOpenOutlineModal,
  onOpenChangeTemplate,
  onOpenGoToPage,
  onOpenDeleteSpecific,
  onOpenClearPage,
  onOpenMoveToTrash,
  onToggleAlignObjects,
  onToggleShowStickyNotes,
  onChangeScrollDirection,
  onOpenToolbarCustomization,
  onToggleTheme,
}) => {
  const [rotateExpanded, setRotateExpanded] = useState(false);
  const [scrollExpanded, setScrollExpanded] = useState(false);

  if (!open) return null;

  const rotateBy = (delta: number): PageRotation => {
    const next = (((currentRotation + delta) % 360) + 360) % 360;
    if (next === 90 || next === 180 || next === 270) return next;
    return 0;
  };

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div className="absolute right-0 top-10 z-40 w-[min(92vw,310px)] max-h-[82vh] overflow-y-auto rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl text-[#1E1D1A] dark:text-[#F2EFE9]">
        {/* Header: Document Title + Quick Action Cards (Search & Read Only) */}
        <div className="p-3.5 pb-3 border-b border-[#EAE6DC] dark:border-[#2C2A26] space-y-3">
          <p className="font-display text-sm font-semibold truncate">{notebookTitle}</p>
          <div className={`grid ${canEdit ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSearch();
              }}
              className="min-h-[60px] rounded-xl border border-[#E6E2D8] dark:border-[#2F2D29] bg-[#F6F3EC] dark:bg-[#252420] hover:bg-[#EFEBE2] dark:hover:bg-[#2E2C27] flex flex-col items-center justify-center gap-1.5 text-xs font-medium transition-colors"
            >
              <Search className="w-4 h-4 text-[#4D4941] dark:text-[#C4BFB4]" />
              <span>{t.navSearch}</span>
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  onToggleReadOnly();
                  onClose();
                }}
                className={`min-h-[60px] rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                  readOnly
                    ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/12 dark:bg-[#52A696]/18 text-[#1F4E46] dark:text-[#78C7B8]'
                    : 'border-[#E6E2D8] dark:border-[#2F2D29] bg-[#F6F3EC] dark:bg-[#252420] hover:bg-[#EFEBE2] dark:hover:bg-[#2E2C27]'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>{t.readOnly}</span>
              </button>
            )}
          </div>
        </div>

        {/* Document Info & Rename */}
        <div className="py-1.5 border-b border-[#EAE6DC] dark:border-[#2C2A26]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDocumentInfo();
            }}
            className="w-full min-h-[42px] px-3.5 flex items-center justify-between gap-2 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
              <span>{t.documentInfo}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8B867C]" />
          </button>
          {canRename && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRename();
              }}
              className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
            >
              <Pencil className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
              <span>{t.rename}</span>
            </button>
          )}
        </div>

        {/* Current Page Section */}
        <div className="py-1.5 border-b border-[#EAE6DC] dark:border-[#2C2A26]">
          <p className="px-3.5 pt-1.5 pb-1 text-[11px] font-semibold text-[#7A756A] dark:text-[#969186]">
            {t.pageLabel} {currentPageNumber}
          </p>

          {canEdit && (
            <>
              <button
                type="button"
            onClick={() => {
              onToggleBookmark();
              onClose();
            }}
            className="w-full min-h-[42px] px-3.5 flex items-center justify-between gap-2 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <Bookmark
                className={`w-4 h-4 ${
                  isBookmarked
                    ? 'text-[#1F4E46] dark:text-[#52A696] fill-current'
                    : 'text-[#666258] dark:text-[#A09B90]'
                }`}
              />
              <span>{isBookmarked ? t.bookmarked : t.bookmarkPage}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCopyPage();
              onClose();
            }}
            className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            <ClipboardCopy className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
            <span>{t.copyPage}</span>
          </button>

          {hasCopiedPage && (
            <button
              type="button"
              onClick={() => {
                onPastePage();
                onClose();
              }}
              className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] text-[#1F4E46] dark:text-[#78C7B8] font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
            >
              <ClipboardPaste className="w-4 h-4" />
              <span>{t.pastePage}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onDuplicatePage();
              onClose();
            }}
            className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            <CopyPlus className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
            <span>{t.duplicatePage}</span>
          </button>

          {/* Rotate Page Expandable Row */}
          <div>
            <button
              type="button"
              onClick={() => setRotateExpanded((v) => !v)}
              className="w-full min-h-[42px] px-3.5 flex items-center justify-between gap-2 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <RotateCw className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                <span>{t.rotatePage}</span>
              </span>
              <span className="flex items-center gap-1 text-xs font-mono-num text-[#7A756A] dark:text-[#969186]">
                {currentRotation > 0 && <span>{currentRotation}°</span>}
                {rotateExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </span>
            </button>
            {rotateExpanded && (
              <div className="px-3.5 pb-2 pt-1 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onRotatePage(rotateBy(90))}
                  className="min-h-[34px] px-2 rounded-lg bg-[#F2EFE8] dark:bg-[#262522] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] text-xs font-medium"
                >
                  {t.rotateRight90}
                </button>
                <button
                  type="button"
                  onClick={() => onRotatePage(rotateBy(-90))}
                  className="min-h-[34px] px-2 rounded-lg bg-[#F2EFE8] dark:bg-[#262522] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] text-xs font-medium"
                >
                  {t.rotateLeft90}
                </button>
                <button
                  type="button"
                  onClick={() => onRotatePage(rotateBy(180))}
                  className="min-h-[34px] px-2 rounded-lg bg-[#F2EFE8] dark:bg-[#262522] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] text-xs font-medium"
                >
                  {t.rotate180}
                </button>
                <button
                  type="button"
                  onClick={() => onRotatePage(0)}
                  className="min-h-[34px] px-2 rounded-lg bg-[#F2EFE8] dark:bg-[#262522] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] text-xs font-medium"
                >
                  {t.rotateReset}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenOutlineModal();
            }}
            className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            <ListTree
              className={`w-4 h-4 ${
                hasOutlineTitle
                  ? 'text-[#1F4E46] dark:text-[#52A696]'
                  : 'text-[#666258] dark:text-[#A09B90]'
              }`}
            />
            <span>{hasOutlineTitle ? t.editOutlineEntry : t.addPageToOutline}</span>
          </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenChangeTemplate();
                }}
                className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                <span>{t.changeTemplate}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGoToPage();
            }}
            className="w-full min-h-[42px] px-3.5 flex items-center justify-between gap-2 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <LogIn className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
              <span>{t.goToPage}</span>
            </span>
            <span className="font-mono-num text-xs text-[#7A756A] dark:text-[#969186]">
              {t.pageOfTotal(currentPageNumber, totalPages)}
            </span>
          </button>
        </div>

        {/* Clear or Trash Page & Object Alignment Sections (Editors Only) */}
        {canEdit && (
          <>
            <div className="py-1.5 border-b border-[#EAE6DC] dark:border-[#2C2A26]">
              <p className="px-3.5 pt-1.5 pb-1 text-[11px] font-semibold text-[#7A756A] dark:text-[#969186]">
                {t.clearOrTrashSection}
              </p>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeleteSpecific();
                }}
                className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
              >
                <Eraser className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                <span>{t.deleteSpecificItems}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenClearPage();
                }}
                className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] text-red-700 dark:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <FileX2 className="w-4 h-4" />
                <span>{t.clearPage}</span>
              </button>

              <button
                type="button"
                disabled={!canDeletePage}
                onClick={() => {
                  onClose();
                  onOpenMoveToTrash();
                }}
                className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] text-red-700 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-35 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t.moveToTrash}</span>
              </button>
            </div>

            {/* Object Alignment Section */}
            <div className="py-1.5 border-b border-[#EAE6DC] dark:border-[#2C2A26]">
              <p className="px-3.5 pt-1.5 pb-1 text-[11px] font-semibold text-[#7A756A] dark:text-[#969186]">
                {t.objectAlignmentSection}
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={alignObjects}
                onClick={onToggleAlignObjects}
                className="w-full min-h-[44px] px-3.5 flex items-center justify-between gap-2 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                  <span>{t.alignObjects}</span>
                </span>
                <MenuSwitch checked={alignObjects} />
              </button>
            </div>
          </>
        )}

        {/* Settings Section */}
        <div className="py-1.5">
          <p className="px-3.5 pt-1.5 pb-1 text-[11px] font-semibold text-[#7A756A] dark:text-[#969186]">
            {t.settingsSection}
          </p>

          <button
            type="button"
            role="switch"
            aria-checked={showStickyNotes}
            onClick={onToggleShowStickyNotes}
            className="w-full min-h-[44px] px-3.5 flex items-center justify-between gap-2 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <StickyNote className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
              <span>{t.showStickyNotes}</span>
            </span>
            <MenuSwitch checked={showStickyNotes} />
          </button>

          {/* Scrolling Direction */}
          <div>
            <button
              type="button"
              onClick={() => setScrollExpanded((v) => !v)}
              className="w-full min-h-[42px] px-3.5 flex items-center justify-between gap-2 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                {scrollDirection === 'vertical' ? (
                  <ArrowUpDown className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                ) : (
                  <ArrowLeftRight className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                )}
                <span>{t.scrollingDirection}</span>
              </span>
              <span className="flex items-center gap-1 text-xs text-[#7A756A] dark:text-[#969186]">
                <span>{scrollDirection === 'vertical' ? t.scrollVertical : t.scrollHorizontal}</span>
                {scrollExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </span>
            </button>
            {scrollExpanded && (
              <div className="px-3.5 pb-2 pt-1 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeScrollDirection('vertical')}
                  className={`min-h-[34px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                    scrollDirection === 'vertical'
                      ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                      : 'bg-[#F2EFE8] dark:bg-[#262522]'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>{t.scrollVertical}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeScrollDirection('horizontal')}
                  className={`min-h-[34px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                    scrollDirection === 'horizontal'
                      ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                      : 'bg-[#F2EFE8] dark:bg-[#262522]'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{t.scrollHorizontal}</span>
                </button>
              </div>
            )}
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenToolbarCustomization();
              }}
              className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
              <span>{t.toolbarCustomization}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onToggleTheme();
              onClose();
            }}
            className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-[13px] hover:bg-[#F3EFE6] dark:hover:bg-[#272522] transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
            ) : (
              <Moon className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
            )}
            <span>{theme === 'dark' ? t.themeLight : t.themeDark}</span>
          </button>
        </div>
      </div>
    </>
  );
};
