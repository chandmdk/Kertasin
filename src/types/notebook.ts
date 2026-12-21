export type ThemeMode = 'light' | 'dark';
export type LanguageCode = 'id' | 'en';

export type PaperTemplate =
  | 'blank'
  | 'ruled-wide'
  | 'ruled-narrow'
  | 'grid'
  | 'dotted'
  | 'cornell'
  | 'planner'
  | 'music';

export type PaperColor = 'white' | 'warm' | 'dark';

export type CoverPattern = 'solid' | 'grid' | 'lines' | 'dots' | 'linen' | 'photo';

export type ToolType =
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'shape'
  | 'lasso'
  | 'tape'
  | 'text'
  | 'sticky'
  | 'pan';

export type LassoMode = 'freehand' | 'rectangular';

export interface LassoFilter {
  handwriting: boolean;
  shapes: boolean;
  textBoxes: boolean;
  images: boolean;
  tapes: boolean;
  stickyNotes: boolean;
}

export type PenStyle = 'fountain' | 'ballpoint' | 'brush';

export type ShapeKind = 'line' | 'arrow' | 'rectangle' | 'ellipse' | 'triangle';

export interface StrokeData {
  id: string;
  tool: 'pen' | 'highlighter';
  penType: PenStyle;
  color: string;
  width: number;
  opacity: number;
  /** Flattened [x, y, pressure, ...] rounded to 1 decimal place for compact Firestore storage */
  points: number[];
}

export interface ShapeData {
  id: string;
  kind: ShapeKind;
  color: string;
  strokeWidth: number;
  fill: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TextBoxData {
  id: string;
  x: number;
  y: number;
  width: number;
  text: string;
  fontSize: number;
  color: string;
  bold: boolean;
}

export type TapePattern = 'stripes' | 'dots' | 'solid';

export interface StudyTapeData {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  pattern: TapePattern;
  revealed: boolean;
}

export interface StickyNoteData {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: string;
}

export interface PageImageData {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
  /** Clockwise rotation angle in degrees (0..359) */
  rotation?: number;
  /** Mirror horizontally (left-right) */
  flipX?: boolean;
  /** Mirror vertically (top-bottom) */
  flipY?: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  theme: ThemeMode;
  language: LanguageCode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FolderItem {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  parentId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LinkAccessLevel = 'off' | 'viewer' | 'editor';
export type CollaboratorRole = 'viewer' | 'editor';
export type AccessRole = 'owner' | 'editor' | 'viewer';

export interface NotebookItem {
  id: string;
  ownerId: string;
  title: string;
  type: 'notebook' | 'pdf';
  folderId: string;
  coverStyle: string;
  coverColor: string;
  coverPattern: CoverPattern;
  defaultTemplate: PaperTemplate;
  defaultPaperColor: PaperColor;
  isFavorite: boolean;
  pageCount: number;
  searchPreview: string;
  linkAccess?: LinkAccessLevel;
  shareToken?: string;
  ownerDisplayName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShareLinkRecord {
  token: string;
  ownerId: string;
  ownerName: string;
  notebookId: string;
  notebookTitle: string;
  role: CollaboratorRole;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CollaborationRecord {
  id: string;
  ownerId: string;
  ownerName: string;
  notebookId: string;
  notebookTitle: string;
  notebookType: 'notebook' | 'pdf';
  coverStyle: string;
  coverColor: string;
  coverPattern: CoverPattern;
  defaultTemplate: PaperTemplate;
  pageCount: number;
  inviteeEmail: string;
  role: CollaboratorRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PresenceRecord {
  uid: string;
  notebookId: string;
  displayName: string;
  photoURL: string;
  color: string;
  activePageNumber: number;
  role: AccessRole;
  lastSeenAt?: unknown;
}

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskLinkedType = 'none' | 'notebook' | 'folder';

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  /** Local calendar date YYYY-MM-DD */
  dueDate: string;
  /** Optional 24h time HH:mm (empty string means all-day) */
  dueTime: string;
  priority: TaskPriority;
  completed: boolean;
  completedAt: unknown | null;
  linkedType: TaskLinkedType;
  linkedId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PageRotation = 0 | 90 | 180 | 270;
export type ScrollDirection = 'vertical' | 'horizontal';

export type CustomizableToolId =
  | 'lasso'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'shape'
  | 'tape'
  | 'text'
  | 'sticky'
  | 'image'
  | 'pan'
  | 'palmRejection';

export interface ToolbarItemConfig {
  id: CustomizableToolId;
  visible: boolean;
}

export interface NotebookPage {
  id: string;
  ownerId: string;
  notebookId: string;
  pageNumber: number;
  template: PaperTemplate;
  paperColor: PaperColor;
  width: number;
  height: number;
  bookmarked: boolean;
  rotation?: PageRotation;
  outlineTitle?: string;
  strokes: StrokeData[];
  shapes: ShapeData[];
  textBoxes: TextBoxData[];
  tapes?: StudyTapeData[];
  stickyNotes?: StickyNoteData[];
  images?: PageImageData[];
  recognizedText: string;
  pdfBgDataUrl: string;
  pdfPageIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/** Validation boundaries synchronized verbatim with firebase-blueprint.json & firestore.rules */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LENGTH: 128,
  MAX_SHARE_TOKEN: 64,
  MAX_DISPLAY_NAME: 120,
  MAX_EMAIL: 200,
  MAX_PHOTO_URL: 500,
  MAX_FOLDER_NAME: 80,
  MAX_TITLE: 120,
  MAX_OUTLINE_TITLE: 120,
  MAX_SEARCH_PREVIEW: 2000,
  MAX_STROKES: 400,
  MAX_SHAPES: 200,
  MAX_TEXTBOXES: 150,
  MAX_TAPES: 80,
  MAX_STICKY_NOTES: 40,
  MAX_IMAGES: 12,
  MAX_IMAGE_DATA_URL: 140000,
  MAX_RECOGNIZED_TEXT: 10000,
  MAX_PDF_BG_LENGTH: 350000,
  MAX_TASK_TITLE: 160,
  MAX_TASK_NOTES: 1000,
  DUE_DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  DUE_TIME_PATTERN: /^([01]\d|2[0-3]):[0-5]\d$/,
  DEFAULT_PAGE_WIDTH: 794,
  DEFAULT_PAGE_HEIGHT: 1123,
} as const;

export interface CoverPreset {
  id: string;
  labelId: string;
  labelEn: string;
  color: string;
  pattern: CoverPattern;
  imageUrl?: string;
  textColor: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'linen-sage',
    labelId: 'Linen Hijau Sage',
    labelEn: 'Sage Bookcloth',
    color: '#6F8675',
    pattern: 'photo',
    imageUrl: '/src/assets/images/cover_linen_sage_1797335529120.jpg',
    textColor: '#F7F5F0',
  },
  {
    id: 'paper-sand',
    labelId: 'Kertas Katun Pasir',
    labelEn: 'Handmade Sand',
    color: '#C9B18B',
    pattern: 'photo',
    imageUrl: '/src/assets/images/cover_paper_sand_1797335526832.jpg',
    textColor: '#25211B',
  },
  {
    id: 'ink-slate',
    labelId: 'Kain Arang Indigo',
    labelEn: 'Archival Slate',
    color: '#2B313B',
    pattern: 'photo',
    imageUrl: '/src/assets/images/cover_ink_slate_1797335528357.jpg',
    textColor: '#F2EFE9',
  },
  {
    id: 'forest-ink',
    labelId: 'Tinta Hutan',
    labelEn: 'Forest Ink',
    color: '#1F4E46',
    pattern: 'linen',
    textColor: '#F6F4EF',
  },
  {
    id: 'warm-ochre',
    labelId: 'Kuning Oker',
    labelEn: 'Warm Ochre',
    color: '#A9793B',
    pattern: 'lines',
    textColor: '#FDFBF7',
  },
  {
    id: 'deep-burgundy',
    labelId: 'Merah Anggur',
    labelEn: 'Deep Burgundy',
    color: '#6C2F39',
    pattern: 'dots',
    textColor: '#FAF5F2',
  },
  {
    id: 'slate-blue',
    labelId: 'Biru Batu',
    labelEn: 'Slate Blue',
    color: '#324B64',
    pattern: 'grid',
    textColor: '#F4F7FA',
  },
  {
    id: 'ivory-minimal',
    labelId: 'Gading Minimalis',
    labelEn: 'Minimal Ivory',
    color: '#EAE4D7',
    pattern: 'solid',
    textColor: '#24221E',
  },
];

export const FOLDER_COLORS = [
  '#1F4E46',
  '#324B64',
  '#8F5B3C',
  '#6C2F39',
  '#5D6D58',
  '#4B4843',
];
