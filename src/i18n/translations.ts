import type { LanguageCode, PaperColor, PaperTemplate, ShapeKind } from '../types/notebook';

export interface Translations {
  appName: string;
  tagline: string;
  signInTitle: string;
  signInSubtitle: string;
  signInWithGoogle: string;
  signingIn: string;
  signOut: string;
  syncSynced: string;
  syncSaving: string;
  syncOffline: string;
  syncError: string;
  installApp: string;
  installOnIOS: string;
  iosInstallTitle: string;
  iosInstallStep1: string;
  iosInstallStep2: string;
  close: string;
  cancel: string;
  save: string;
  create: string;
  delete: string;
  rename: string;
  move: string;
  confirm: string;
  navAllDocs: string;
  navFolders: string;
  navFavorites: string;
  navSearch: string;
  newNotebook: string;
  newFolder: string;
  importPdf: string;
  importingPdf: string;
  importPdfTitle: string;
  importPdfSubtitle: string;
  importPdfChooseBtn: string;
  importPdfDropHint: string;
  importPdfLimitNote: string;
  importPdfSavingCloud: string;
  importPdfTryAnother: string;
  importPdfPasswordTitle: string;
  importPdfPasswordPlaceholder: string;
  importPdfUnlockBtn: string;
  importPdfErrNotPdf: string;
  importPdfErrEmpty: string;
  importPdfErrTooLarge: string;
  importPdfErrInvalidPassword: string;
  importPdfErrCorrupt: string;
  importPdfErrTimeout: string;
  importPdfErrGeneric: string;
  searchPlaceholder: string;
  noSearchResults: string;
  emptyLibraryTitle: string;
  emptyLibraryDesc: string;
  emptyFavoritesTitle: string;
  emptyFavoritesDesc: string;
  emptyFolderTitle: string;
  emptyFolderDesc: string;
  rootLibrary: string;
  pagesCount: (count: number) => string;
  pdfDocument: string;
  notebookDocument: string;
  favorite: string;
  unfavorite: string;
  editNotebook: string;
  deleteNotebookConfirm: string;
  deleteFolderConfirm: string;
  notebookTitleLabel: string;
  notebookTitlePlaceholder: string;
  folderNameLabel: string;
  folderNamePlaceholder: string;
  folderLabel: string;
  noFolder: string;
  coverLabel: string;
  templateLabel: string;
  paperColorLabel: string;
  themeLight: string;
  themeDark: string;
  languageSwitch: string;
  backToLibrary: string;
  pageLabel: string;
  addPage: string;
  duplicatePage: string;
  deletePage: string;
  deletePageConfirm: string;
  changeTemplate: string;
  bookmarkPage: string;
  bookmarked: string;
  bookmarksTitle: string;
  noBookmarks: string;
  pagesDrawerTitle: string;
  exportTitle: string;
  exportCurrentPng: string;
  exportFullPdf: string;
  exporting: string;
  toolPen: string;
  toolHighlighter: string;
  toolEraser: string;
  toolShape: string;
  toolLasso: string;
  toolText: string;
  toolTape: string;
  toolSticky: string;
  toolImage: string;
  toolPan: string;
  lassoSelectionTitle: string;
  lassoTypeLabel: string;
  lassoFreehand: string;
  lassoRectangular: string;
  lassoIncludedLabel: string;
  lassoFilterHandwriting: string;
  lassoFilterImages: string;
  lassoFilterShapes: string;
  lassoFilterTextBoxes: string;
  lassoFilterTape: string;
  lassoFilterStickyNotes: string;
  drawAndHoldLabel: string;
  shapeFillLabel: string;
  tapeHideAll: string;
  tapeRevealAll: string;
  tapeHint: string;
  stickyPlaceholder: string;
  stickyTapHint: string;
  imageInsertLabel: string;
  imageLimitReached: string;
  imageDuplicate: string;
  imageResizeHandle: string;
  imageRotate90: string;
  imageRotateHandle: string;
  imageFlipHorizontal: string;
  imageFlipVertical: string;
  penFountain: string;
  penBallpoint: string;
  penBrush: string;
  eraserStroke: string;
  eraserPrecision: string;
  clearPage: string;
  clearPageConfirm: string;
  palmRejectionOn: string;
  palmRejectionOff: string;
  stylusOnlyHint: string;
  undo: string;
  redo: string;
  zoomReset: string;
  ocrTitle: string;
  ocrPageBtn: string;
  ocrSelectionBtn: string;
  ocrProcessing: string;
  ocrEmpty: string;
  ocrCopy: string;
  ocrCopied: string;
  ocrInsertTextBox: string;
  ocrSavedIndex: string;
  ocrError: string;
  lassoActions: string;
  lassoRecolor: string;
  lassoDelete: string;
  lassoToText: string;
  lassoHint: string;
  textPlaceholder: string;
  textTapHint: string;
  searchInBook: string;
  searchInBookPlaceholder: string;
  noMatchesInBook: string;
  matchedOnPage: (num: number) => string;
  templates: Record<PaperTemplate, string>;
  paperColors: Record<PaperColor, string>;
  shapes: Record<ShapeKind, string>;
  featureStylus: string;
  featurePdf: string;
  featureOcr: string;
  featureCloud: string;
  offlineBanner: string;
  sortUpdated: string;
  sortTitle: string;
  allFolders: string;
  openNotebook: string;
  savedNotice: string;
  // GoodNotes More (...) Menu & Modals
  readOnly: string;
  readOnlyActiveBanner: string;
  exitReadOnly: string;
  documentInfo: string;
  docInfoType: string;
  docInfoPages: string;
  docInfoBookmarks: string;
  docInfoOutlineCount: string;
  docInfoAnnotations: string;
  docInfoCreated: string;
  docInfoUpdated: string;
  renameDocument: string;
  copyPage: string;
  pastePage: string;
  pageCopiedNotice: string;
  pagePastedNotice: string;
  rotatePage: string;
  rotateRight90: string;
  rotateLeft90: string;
  rotate180: string;
  rotateReset: string;
  addPageToOutline: string;
  editOutlineEntry: string;
  removeOutlineEntry: string;
  outlineTabLabel: string;
  outlinePlaceholder: string;
  noOutlineEntries: string;
  goToPage: string;
  goToPagePlaceholder: string;
  pageOfTotal: (current: number, total: number) => string;
  clearOrTrashSection: string;
  deleteSpecificItems: string;
  deleteSpecificItemsDesc: string;
  deleteSelectedBtn: string;
  nothingSelected: string;
  moveToTrash: string;
  objectAlignmentSection: string;
  alignObjects: string;
  settingsSection: string;
  showStickyNotes: string;
  scrollingDirection: string;
  scrollVertical: string;
  scrollHorizontal: string;
  toolbarCustomization: string;
  toolbarCustomizationDesc: string;
  resetDefault: string;
  // Sharing & Real-Time Collaboration
  navShared: string;
  shareAndCollaborate: string;
  shareModalTitle: string;
  inviteByEmailLabel: string;
  inviteEmailPlaceholder: string;
  inviteBtn: string;
  roleViewer: string;
  roleEditor: string;
  roleOwner: string;
  collaboratorsListTitle: string;
  noCollaboratorsYet: string;
  removeAccess: string;
  linkAccessTitle: string;
  linkAccessOff: string;
  linkAccessOffDesc: string;
  linkAccessViewer: string;
  linkAccessViewerDesc: string;
  linkAccessEditor: string;
  linkAccessEditorDesc: string;
  copyLink: string;
  linkCopiedNotice: string;
  regenerateLink: string;
  linkRegeneratedNotice: string;
  inviteSentNotice: string;
  invalidEmailNotice: string;
  cannotInviteSelfNotice: string;
  sharedByLabel: (name: string) => string;
  emptySharedTitle: string;
  emptySharedDesc: string;
  leaveSharedNote: string;
  leaveSharedConfirm: string;
  viewerModeBanner: string;
  signInToEditBanner: string;
  signInToEditBtn: string;
  signInShortBtn: string;
  shareLinkNotFoundTitle: string;
  shareLinkNotFoundDesc: string;
  backHomeBtn: string;
  liveActiveNow: (count: number) => string;
  onPageNum: (num: number) => string;
  sharedLabel: string;
  // Timeline & Tasks
  navTimeline: string;
  timelineTitle: string;
  timelineViewList: string;
  timelineViewCalendar: string;
  newTask: string;
  editTask: string;
  deleteTaskConfirm: string;
  taskTitleLabel: string;
  taskTitlePlaceholder: string;
  taskDueDateLabel: string;
  taskDueTimeLabel: string;
  taskDueTimeOptionalHint: string;
  taskPriorityLabel: string;
  priorityHigh: string;
  priorityMedium: string;
  priorityLow: string;
  taskNotesLabel: string;
  taskNotesPlaceholder: string;
  taskLinkLabel: string;
  taskLinkNone: string;
  taskLinkNotebook: string;
  taskLinkFolder: string;
  taskSelectNotebook: string;
  taskSelectFolder: string;
  taskFilterActive: string;
  taskFilterAll: string;
  taskFilterCompleted: string;
  taskFilterAllPriorities: string;
  taskSearchPlaceholder: string;
  bucketOverdue: string;
  bucketToday: string;
  bucketTomorrow: string;
  bucketThisWeek: string;
  bucketUpcoming: string;
  bucketCompleted: string;
  summaryOverdue: string;
  summaryToday: string;
  summaryUpcoming: string;
  summaryDone: string;
  emptyTimelineTitle: string;
  emptyTimelineDesc: string;
  emptyDayTasks: string;
  addTaskOnDate: string;
  calendarTodayBtn: string;
  allDayLabel: string;
  daysOverdue: (days: number) => string;
  daysLeft: (days: number) => string;
  taskAddedNotice: string;
  taskUpdatedNotice: string;
  taskCompletedNotice: string;
  taskReopenedNotice: string;
  taskDeletedNotice: string;
  markComplete: string;
  markIncomplete: string;
}

const id: Translations = {
  appName: 'Kertas',
  tagline: 'Buku tulis digital & anotasi PDF lintas perangkat',
  signInTitle: 'Catatan kertas yang tersinkron di setiap perangkat.',
  signInSubtitle:
    'Tulis memakai stylus di iPad atau tablet, beri anotasi pada PDF, ubah tulisan tangan menjadi teks, lalu lanjutkan dari ponsel kapan pun.',
  signInWithGoogle: 'Masuk dengan Google',
  signingIn: 'Menghubungkan akun...',
  signOut: 'Keluar',
  syncSynced: 'Tersinkronisasi',
  syncSaving: 'Menyimpan...',
  syncOffline: 'Luring',
  syncError: 'Gagal sinkron',
  installApp: 'Pasang Aplikasi',
  installOnIOS: 'Pasang di iPhone / iPad',
  iosInstallTitle: 'Pasang Kertas di iPhone & iPad',
  iosInstallStep1: 'Ketuk ikon Bagikan pada bilah bawah Safari.',
  iosInstallStep2: 'Pilih Tambah ke Layar Utama untuk membuka dalam mode penuh.',
  close: 'Tutup',
  cancel: 'Batal',
  save: 'Simpan',
  create: 'Buat',
  delete: 'Hapus',
  rename: 'Ubah Nama',
  move: 'Pindahkan',
  confirm: 'Ya, Lanjutkan',
  navAllDocs: 'Dokumen',
  navFolders: 'Folder',
  navFavorites: 'Favorit',
  navSearch: 'Cari',
  newNotebook: 'Buku Baru',
  newFolder: 'Folder Baru',
  importPdf: 'Impor PDF',
  importingPdf: 'Memproses halaman PDF...',
  importPdfTitle: 'Impor Dokumen PDF',
  importPdfSubtitle: 'Pilih file PDF dari perangkat Anda untuk dijadikan buku catatan yang bisa dicorat-coret.',
  importPdfChooseBtn: 'Pilih File PDF',
  importPdfDropHint: 'atau seret & lepas file PDF ke area ini',
  importPdfLimitNote: 'Maksimal 40 halaman pertama · ukuran file hingga 60 MB',
  importPdfSavingCloud: 'Menyimpan halaman ke cloud...',
  importPdfTryAnother: 'Pilih File Lain',
  importPdfPasswordTitle: 'PDF ini dilindungi kata sandi',
  importPdfPasswordPlaceholder: 'Masukkan kata sandi PDF...',
  importPdfUnlockBtn: 'Buka & Impor',
  importPdfErrNotPdf: 'File yang dipilih bukan dokumen PDF yang valid.',
  importPdfErrEmpty: 'File PDF kosong atau tidak dapat dibaca.',
  importPdfErrTooLarge: 'Ukuran file PDF melebihi batas maksimal 60 MB.',
  importPdfErrInvalidPassword: 'Kata sandi PDF salah. Silakan coba lagi.',
  importPdfErrCorrupt: 'File PDF tampak rusak atau formatnya tidak didukung.',
  importPdfErrTimeout: 'Waktu membaca PDF habis. Coba file lain atau muat ulang halaman.',
  importPdfErrGeneric: 'Gagal mengimpor PDF. Periksa koneksi internet Anda lalu coba lagi.',
  searchPlaceholder: 'Cari judul buku, folder, teks ketik, atau tulisan tangan...',
  noSearchResults: 'Tidak ditemukan catatan yang cocok.',
  emptyLibraryTitle: 'Rak buku masih kosong',
  emptyLibraryDesc: 'Buat buku catatan baru dengan template pilihan atau impor PDF untuk dicorat-coret.',
  emptyFavoritesTitle: 'Belum ada favorit',
  emptyFavoritesDesc: 'Tandai buku penting dengan ikon bintang agar tampil di sini.',
  emptyFolderTitle: 'Folder belum berisi buku',
  emptyFolderDesc: 'Buat buku baru atau impor dokumen PDF ke folder ini.',
  rootLibrary: 'Pustaka Utama',
  pagesCount: (count) => `${count} hal.`,
  pdfDocument: 'PDF',
  notebookDocument: 'Buku',
  favorite: 'Favoritkan',
  unfavorite: 'Hapus Favorit',
  editNotebook: 'Ubah Sampul & Info',
  deleteNotebookConfirm: 'Hapus buku ini beserta semua halamannya?',
  deleteFolderConfirm: 'Hapus folder ini? Buku di dalamnya dipindahkan ke Pustaka Utama.',
  notebookTitleLabel: 'Judul Buku',
  notebookTitlePlaceholder: 'Misal: Ringkasan Kuliah',
  folderNameLabel: 'Nama Folder',
  folderNamePlaceholder: 'Misal: Semester 4, Proyek',
  folderLabel: 'Folder',
  noFolder: 'Pustaka Utama',
  coverLabel: 'Desain Sampul',
  templateLabel: 'Template Kertas',
  paperColorLabel: 'Warna Kertas',
  themeLight: 'Terang',
  themeDark: 'Gelap',
  languageSwitch: 'ID / EN',
  backToLibrary: 'Pustaka',
  pageLabel: 'Hal.',
  addPage: 'Tambah Halaman',
  duplicatePage: 'Duplikat Halaman',
  deletePage: 'Hapus Halaman',
  deletePageConfirm: 'Hapus halaman ini secara permanen?',
  changeTemplate: 'Ubah Template Kertas',
  bookmarkPage: 'Tandai Halaman',
  bookmarked: 'Ditandai',
  bookmarksTitle: 'Halaman Ditandai',
  noBookmarks: 'Belum ada halaman yang ditandai.',
  pagesDrawerTitle: 'Halaman',
  exportTitle: 'Ekspor Catatan',
  exportCurrentPng: 'Simpan Halaman Ini (PNG)',
  exportFullPdf: 'Simpan Seluruh Buku (PDF)',
  exporting: 'Menyiapkan berkas...',
  toolPen: 'Pena',
  toolHighlighter: 'Stabilo',
  toolEraser: 'Penghapus',
  toolShape: 'Bentuk',
  toolLasso: 'Lasso',
  toolText: 'Teks',
  toolTape: 'Pita Belajar',
  toolSticky: 'Catatan Tempel',
  toolImage: 'Sisipkan Gambar',
  toolPan: 'Geser',
  lassoSelectionTitle: 'Seleksi Lasso',
  lassoTypeLabel: 'Tipe Lasso',
  lassoFreehand: 'Bebas',
  lassoRectangular: 'Kotak',
  lassoIncludedLabel: 'Termasuk dalam Seleksi',
  lassoFilterHandwriting: 'Tulisan Tangan',
  lassoFilterImages: 'Gambar',
  lassoFilterShapes: 'Bentuk',
  lassoFilterTextBoxes: 'Kotak Teks',
  lassoFilterTape: 'Pita Belajar',
  lassoFilterStickyNotes: 'Catatan Tempel',
  drawAndHoldLabel: 'Tahan ujung garis jadi bentuk rapi',
  shapeFillLabel: 'Isi warna lembut',
  tapeHideAll: 'Tutup Semua',
  tapeRevealAll: 'Buka Semua',
  tapeHint: 'Seret di atas teks untuk menutup; ketuk pita untuk mengintip',
  stickyPlaceholder: 'Tulis catatan singkat...',
  stickyTapHint: 'Ketuk area halaman untuk menempel catatan',
  imageInsertLabel: 'Sisipkan Gambar',
  imageLimitReached: 'Maksimal 12 gambar per halaman.',
  imageDuplicate: 'Duplikat Gambar',
  imageResizeHandle: 'Ubah Ukuran Gambar',
  imageRotate90: 'Putar 90°',
  imageRotateHandle: 'Putar Bebas Gambar',
  imageFlipHorizontal: 'Balik Horizontal',
  imageFlipVertical: 'Balik Vertikal',
  penFountain: 'Fountain',
  penBallpoint: 'Pulpen',
  penBrush: 'Kuas',
  eraserStroke: 'Goresan',
  eraserPrecision: 'Presisi',
  clearPage: 'Bersihkan Halaman',
  clearPageConfirm: 'Bersihkan seluruh coretan, bentuk, dan teks pada halaman ini?',
  palmRejectionOn: 'Khusus Stylus',
  palmRejectionOff: 'Sentuh & Stylus',
  stylusOnlyHint: 'Hanya stylus menggambar; jari menggeser & zoom',
  undo: 'Urungkan',
  redo: 'Ulangi',
  zoomReset: 'Reset Zoom',
  ocrTitle: 'Tulisan Tangan ke Teks',
  ocrPageBtn: 'Tulisan → Teks',
  ocrSelectionBtn: 'Ubah ke Teks',
  ocrProcessing: 'Mengenali tulisan tangan...',
  ocrEmpty: 'Tidak ada tulisan tangan yang terdeteksi.',
  ocrCopy: 'Salin Teks',
  ocrCopied: 'Tersalin',
  ocrInsertTextBox: 'Sisipkan ke Kertas',
  ocrSavedIndex: 'Tersimpan di indeks pencarian',
  ocrError: 'Gagal mengenali tulisan tangan. Coba lagi.',
  lassoActions: 'Pilihan Lasso',
  lassoRecolor: 'Warna',
  lassoDelete: 'Hapus',
  lassoToText: 'Ke Teks',
  lassoHint: 'Lingkari coretan untuk memilih lalu seret untuk memindahkan',
  textPlaceholder: 'Ketik catatan...',
  textTapHint: 'Ketuk area kertas untuk menambah kotak teks',
  searchInBook: 'Cari di Buku',
  searchInBookPlaceholder: 'Cari teks ketik atau hasil OCR...',
  noMatchesInBook: 'Tidak ditemukan teks yang cocok di buku ini.',
  matchedOnPage: (num) => `Halaman ${num}`,
  templates: {
    blank: 'Polos',
    'ruled-wide': 'Garis Lebar',
    'ruled-narrow': 'Garis Rapat',
    grid: 'Kotak-kotak',
    dotted: 'Titik-titik',
    cornell: 'Cornell',
    planner: 'Perencana',
    music: 'Partitur',
  },
  paperColors: {
    white: 'Putih',
    warm: 'Hangat',
    dark: 'Gelap',
  },
  shapes: {
    line: 'Garis',
    arrow: 'Panah',
    rectangle: 'Persegi',
    ellipse: 'Lingkaran',
    triangle: 'Segitiga',
  },
  featureStylus: 'Stylus Pen & Palm Rejection',
  featurePdf: 'Impor & Anotasi PDF',
  featureOcr: 'Tulisan Tangan ke Teks',
  featureCloud: 'Sinkronisasi Cloud Real-Time',
  offlineBanner: 'Sedang luring — Perubahan disimpan lokal dan akan disinkronkan kembali.',
  sortUpdated: 'Terbaru',
  sortTitle: 'Judul A–Z',
  allFolders: 'Semua Folder',
  openNotebook: 'Buka Buku',
  savedNotice: 'Tersimpan',
  readOnly: 'Baca Saja',
  readOnlyActiveBanner: 'Mode Baca Saja — Pita Belajar tetap bisa diketuk',
  exitReadOnly: 'Edit',
  documentInfo: 'Info Dokumen',
  docInfoType: 'Jenis',
  docInfoPages: 'Jumlah Halaman',
  docInfoBookmarks: 'Halaman Ditandai',
  docInfoOutlineCount: 'Entri Daftar Isi',
  docInfoAnnotations: 'Ringkasan Anotasi',
  docInfoCreated: 'Dibuat',
  docInfoUpdated: 'Terakhir Diubah',
  renameDocument: 'Ubah Nama Dokumen',
  copyPage: 'Salin Halaman',
  pastePage: 'Tempel Halaman',
  pageCopiedNotice: 'Halaman disalin ke clipboard',
  pagePastedNotice: 'Halaman berhasil ditempel',
  rotatePage: 'Putar Halaman',
  rotateRight90: 'Putar 90° Kanan',
  rotateLeft90: 'Putar 90° Kiri',
  rotate180: 'Putar 180°',
  rotateReset: 'Normal (0°)',
  addPageToOutline: 'Tambahkan ke Daftar Isi',
  editOutlineEntry: 'Ubah Judul Daftar Isi',
  removeOutlineEntry: 'Hapus dari Daftar Isi',
  outlineTabLabel: 'Daftar Isi',
  outlinePlaceholder: 'Misal: Bab 5 — Neoplasia',
  noOutlineEntries: 'Belum ada halaman di Daftar Isi.',
  goToPage: 'Ke Halaman',
  goToPagePlaceholder: 'Nomor halaman...',
  pageOfTotal: (current, total) => `${current} dari ${total}`,
  clearOrTrashSection: 'Bersihkan atau Hapus Halaman',
  deleteSpecificItems: 'Hapus Item Tertentu',
  deleteSpecificItemsDesc: 'Pilih jenis elemen yang ingin dihapus dari halaman aktif:',
  deleteSelectedBtn: 'Hapus Terpilih',
  nothingSelected: 'Pilih minimal satu jenis item.',
  moveToTrash: 'Hapus Halaman Ini',
  objectAlignmentSection: 'Perataan Objek',
  alignObjects: 'Ratakan Objek (Snap)',
  settingsSection: 'Pengaturan',
  showStickyNotes: 'Tampilkan Catatan Tempel',
  scrollingDirection: 'Arah Gulir',
  scrollVertical: 'Vertikal',
  scrollHorizontal: 'Horizontal',
  toolbarCustomization: 'Kustomisasi Toolbar',
  toolbarCustomizationDesc: 'Atur alat yang tampil di toolbar atas serta urutannya:',
  resetDefault: 'Reset Bawaan',
  navShared: 'Dibagikan',
  shareAndCollaborate: 'Bagikan & Kolaborasi',
  shareModalTitle: 'Bagikan Catatan',
  inviteByEmailLabel: 'Undang lewat akun Google (email)',
  inviteEmailPlaceholder: 'nama@gmail.com',
  inviteBtn: 'Undang',
  roleViewer: 'Lihat Saja',
  roleEditor: 'Bisa Edit',
  roleOwner: 'Pemilik',
  collaboratorsListTitle: 'Orang dengan akses',
  noCollaboratorsYet: 'Belum ada kolaborator yang diundang.',
  removeAccess: 'Cabut akses',
  linkAccessTitle: 'Akses lewat tautan (link)',
  linkAccessOff: 'Pribadi (Mati)',
  linkAccessOffDesc: 'Hanya pemilik dan akun yang diundang yang bisa membuka.',
  linkAccessViewer: 'Lihat Saja lewat link',
  linkAccessViewerDesc: 'Siapa saja dengan link bisa membaca tanpa perlu login.',
  linkAccessEditor: 'Bisa Edit lewat link',
  linkAccessEditorDesc: 'Siapa saja dengan link bisa mengedit setelah masuk akun Google.',
  copyLink: 'Salin Link',
  linkCopiedNotice: 'Tautan catatan disalin',
  regenerateLink: 'Buat Ulang Link',
  linkRegeneratedNotice: 'Link lama dinonaktifkan dan link baru dibuat',
  inviteSentNotice: 'Kolaborator ditambahkan',
  invalidEmailNotice: 'Masukkan alamat email yang valid.',
  cannotInviteSelfNotice: 'Anda sudah menjadi pemilik catatan ini.',
  sharedByLabel: (name) => `Oleh ${name}`,
  emptySharedTitle: 'Belum ada catatan dibagikan',
  emptySharedDesc: 'Catatan yang dibagikan orang lain ke akun Google Anda akan muncul di sini.',
  leaveSharedNote: 'Keluar dari Berbagi',
  leaveSharedConfirm: 'Hapus catatan ini dari daftar Dibagikan Anda?',
  viewerModeBanner: 'Mode Lihat Saja — Ketuk Pita Belajar untuk latihan hafalan',
  signInToEditBanner: 'Tautan ini mengizinkan edit — Masuk akun Google untuk mulai berkolaborasi',
  signInToEditBtn: 'Masuk untuk Mengedit',
  signInShortBtn: 'Masuk',
  shareLinkNotFoundTitle: 'Tautan catatan tidak tersedia',
  shareLinkNotFoundDesc:
    'Tautan mungkin sudah dinonaktifkan oleh pemiliknya, dibuat ulang, atau tidak valid.',
  backHomeBtn: 'Ke Pustaka Kertas',
  liveActiveNow: (count) => `${count} aktif`,
  onPageNum: (num) => `Hal. ${num}`,
  sharedLabel: 'Dibagikan',
  navTimeline: 'Timeline',
  timelineTitle: 'Timeline Tugas',
  timelineViewList: 'Daftar',
  timelineViewCalendar: 'Kalender',
  newTask: 'Tugas Baru',
  editTask: 'Ubah Tugas',
  deleteTaskConfirm: 'Hapus tugas ini dari Timeline?',
  taskTitleLabel: 'Judul Tugas',
  taskTitlePlaceholder: 'Misal: Kumpulkan Makalah Patologi Bab 5',
  taskDueDateLabel: 'Tanggal Deadline',
  taskDueTimeLabel: 'Jam Deadline',
  taskDueTimeOptionalHint: 'Opsional (kosongkan untuk sepanjang hari)',
  taskPriorityLabel: 'Prioritas',
  priorityHigh: 'Tinggi',
  priorityMedium: 'Sedang',
  priorityLow: 'Rendah',
  taskNotesLabel: 'Catatan',
  taskNotesPlaceholder: 'Detail tugas, referensi halaman, atau pengingat...',
  taskLinkLabel: 'Tautkan ke Pustaka',
  taskLinkNone: 'Tidak ditautkan',
  taskLinkNotebook: 'Buku Catatan',
  taskLinkFolder: 'Folder',
  taskSelectNotebook: 'Pilih buku catatan...',
  taskSelectFolder: 'Pilih folder...',
  taskFilterActive: 'Aktif',
  taskFilterAll: 'Semua',
  taskFilterCompleted: 'Selesai',
  taskFilterAllPriorities: 'Semua Prioritas',
  taskSearchPlaceholder: 'Cari tugas atau catatan...',
  bucketOverdue: 'Terlambat',
  bucketToday: 'Hari Ini',
  bucketTomorrow: 'Besok',
  bucketThisWeek: 'Minggu Ini',
  bucketUpcoming: 'Mendatang',
  bucketCompleted: 'Selesai',
  summaryOverdue: 'Terlambat',
  summaryToday: 'Hari Ini',
  summaryUpcoming: 'Mendatang',
  summaryDone: 'Selesai',
  emptyTimelineTitle: 'Belum ada tugas di Timeline',
  emptyTimelineDesc: 'Tambahkan tugas beserta tanggal deadline dan tautkan ke buku catatan Anda agar semua tenggat waktu tetap terkendali.',
  emptyDayTasks: 'Tidak ada deadline tugas di tanggal ini.',
  addTaskOnDate: 'Tambah di Tanggal Ini',
  calendarTodayBtn: 'Hari Ini',
  allDayLabel: 'Sepanjang hari',
  daysOverdue: (days) => (days <= 0 ? 'Lewat jam deadline' : `Terlambat ${days} hari`),
  daysLeft: (days) => (days === 1 ? 'Besok' : `${days} hari lagi`),
  taskAddedNotice: 'Tugas ditambahkan ke Timeline',
  taskUpdatedNotice: 'Tugas diperbarui',
  taskCompletedNotice: 'Tugas ditandai selesai',
  taskReopenedNotice: 'Tugas dibuka kembali',
  taskDeletedNotice: 'Tugas dihapus',
  markComplete: 'Tandai selesai',
  markIncomplete: 'Buka kembali tugas',
};

const en: Translations = {
  appName: 'Kertas',
  tagline: 'Cross-device digital notebook & PDF annotation',
  signInTitle: 'Paper-and-ink notes synced across every device.',
  signInSubtitle:
    'Write with a stylus on iPad or tablet, mark up PDF files freely, turn handwriting into searchable text, and pick up on your phone.',
  signInWithGoogle: 'Sign in with Google',
  signingIn: 'Signing in...',
  signOut: 'Sign Out',
  syncSynced: 'Synced',
  syncSaving: 'Saving...',
  syncOffline: 'Offline',
  syncError: 'Sync error',
  installApp: 'Install App',
  installOnIOS: 'Install on iOS / iPad',
  iosInstallTitle: 'Install Kertas on iPhone & iPad',
  iosInstallStep1: 'Tap the Share icon in the Safari toolbar.',
  iosInstallStep2: 'Choose Add to Home Screen for full-screen access.',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  create: 'Create',
  delete: 'Delete',
  rename: 'Rename',
  move: 'Move',
  confirm: 'Confirm',
  navAllDocs: 'Documents',
  navFolders: 'Folders',
  navFavorites: 'Favorites',
  navSearch: 'Search',
  newNotebook: 'New Notebook',
  newFolder: 'New Folder',
  importPdf: 'Import PDF',
  importingPdf: 'Processing PDF pages...',
  importPdfTitle: 'Import PDF Document',
  importPdfSubtitle: 'Choose a PDF file from your device to annotate as a synced notebook.',
  importPdfChooseBtn: 'Choose PDF File',
  importPdfDropHint: 'or drag and drop a PDF file here',
  importPdfLimitNote: 'Up to first 40 pages · file size up to 60 MB',
  importPdfSavingCloud: 'Saving pages to cloud...',
  importPdfTryAnother: 'Choose Another File',
  importPdfPasswordTitle: 'This PDF is password-protected',
  importPdfPasswordPlaceholder: 'Enter PDF password...',
  importPdfUnlockBtn: 'Unlock & Import',
  importPdfErrNotPdf: 'The selected file is not a valid PDF document.',
  importPdfErrEmpty: 'The selected PDF file is empty or unreadable.',
  importPdfErrTooLarge: 'PDF file exceeds the 60 MB size limit.',
  importPdfErrInvalidPassword: 'Incorrect PDF password. Please try again.',
  importPdfErrCorrupt: 'This PDF appears to be corrupted or unsupported.',
  importPdfErrTimeout: 'Timed out while reading the PDF. Try another file or reload.',
  importPdfErrGeneric: 'Failed to import PDF. Check your connection and try again.',
  searchPlaceholder: 'Search titles, folders, typed text, or handwriting...',
  noSearchResults: 'No matching notes found.',
  emptyLibraryTitle: 'Your shelf is empty',
  emptyLibraryDesc: 'Create a notebook with custom paper templates or import a PDF to annotate.',
  emptyFavoritesTitle: 'No favorites yet',
  emptyFavoritesDesc: 'Star notebooks to keep them pinned here.',
  emptyFolderTitle: 'Folder is empty',
  emptyFolderDesc: 'Create a notebook or import a PDF into this folder.',
  rootLibrary: 'All Documents',
  pagesCount: (count) => `${count} ${count === 1 ? 'page' : 'pages'}`,
  pdfDocument: 'PDF',
  notebookDocument: 'Notebook',
  favorite: 'Favorite',
  unfavorite: 'Remove Favorite',
  editNotebook: 'Edit Cover & Info',
  deleteNotebookConfirm: 'Delete this notebook and all its pages?',
  deleteFolderConfirm: 'Delete this folder? Its notebooks will move to All Documents.',
  notebookTitleLabel: 'Notebook Title',
  notebookTitlePlaceholder: 'e.g. Lecture Notes',
  folderNameLabel: 'Folder Name',
  folderNamePlaceholder: 'e.g. Term 4, Projects',
  folderLabel: 'Folder',
  noFolder: 'All Documents',
  coverLabel: 'Cover Design',
  templateLabel: 'Paper Template',
  paperColorLabel: 'Paper Color',
  themeLight: 'Light',
  themeDark: 'Dark',
  languageSwitch: 'ID / EN',
  backToLibrary: 'Library',
  pageLabel: 'Page',
  addPage: 'Add Page',
  duplicatePage: 'Duplicate Page',
  deletePage: 'Delete Page',
  deletePageConfirm: 'Permanently delete this page?',
  changeTemplate: 'Change Template',
  bookmarkPage: 'Bookmark Page',
  bookmarked: 'Bookmarked',
  bookmarksTitle: 'Bookmarked Pages',
  noBookmarks: 'No bookmarked pages yet.',
  pagesDrawerTitle: 'Pages',
  exportTitle: 'Export Notes',
  exportCurrentPng: 'Export Current Page (PNG)',
  exportFullPdf: 'Export Full Notebook (PDF)',
  exporting: 'Preparing export...',
  toolPen: 'Pen',
  toolHighlighter: 'Highlighter',
  toolEraser: 'Eraser',
  toolShape: 'Shapes',
  toolLasso: 'Lasso',
  toolText: 'Text',
  toolTape: 'Study Tape',
  toolSticky: 'Sticky Note',
  toolImage: 'Insert Image',
  toolPan: 'Pan',
  lassoSelectionTitle: 'Lasso Selection',
  lassoTypeLabel: 'Lasso Type',
  lassoFreehand: 'Freehand',
  lassoRectangular: 'Rectangular',
  lassoIncludedLabel: 'Included in Selection',
  lassoFilterHandwriting: 'Handwriting',
  lassoFilterImages: 'Images',
  lassoFilterShapes: 'Shapes',
  lassoFilterTextBoxes: 'Text Boxes',
  lassoFilterTape: 'Tape',
  lassoFilterStickyNotes: 'Sticky Notes',
  drawAndHoldLabel: 'Draw & hold to snap shapes',
  shapeFillLabel: 'Soft fill',
  tapeHideAll: 'Hide All',
  tapeRevealAll: 'Reveal All',
  tapeHint: 'Drag over terms to mask; tap any tape strip to peek',
  stickyPlaceholder: 'Write a quick note...',
  stickyTapHint: 'Tap anywhere on the page to place a sticky note',
  imageInsertLabel: 'Insert Image',
  imageLimitReached: 'Maximum 12 images per page.',
  imageDuplicate: 'Duplicate Image',
  imageResizeHandle: 'Resize Image',
  imageRotate90: 'Rotate 90°',
  imageRotateHandle: 'Rotate Image',
  imageFlipHorizontal: 'Flip Horizontal',
  imageFlipVertical: 'Flip Vertical',
  penFountain: 'Fountain',
  penBallpoint: 'Ballpoint',
  penBrush: 'Brush',
  eraserStroke: 'Stroke',
  eraserPrecision: 'Precision',
  clearPage: 'Clear Page',
  clearPageConfirm: 'Clear all ink, shapes, and text boxes on this page?',
  palmRejectionOn: 'Stylus Only',
  palmRejectionOff: 'Touch & Stylus',
  stylusOnlyHint: 'Only stylus draws; finger pans & zooms',
  undo: 'Undo',
  redo: 'Redo',
  zoomReset: 'Reset Zoom',
  ocrTitle: 'Handwriting to Text',
  ocrPageBtn: 'Handwriting → Text',
  ocrSelectionBtn: 'Convert to Text',
  ocrProcessing: 'Recognizing handwriting...',
  ocrEmpty: 'No legible handwriting detected.',
  ocrCopy: 'Copy Text',
  ocrCopied: 'Copied',
  ocrInsertTextBox: 'Insert on Page',
  ocrSavedIndex: 'Saved to search index',
  ocrError: 'Handwriting recognition failed. Try again.',
  lassoActions: 'Lasso Selection',
  lassoRecolor: 'Recolor',
  lassoDelete: 'Delete',
  lassoToText: 'To Text',
  lassoHint: 'Circle strokes to select, then drag to move',
  textPlaceholder: 'Type note...',
  textTapHint: 'Tap anywhere on the paper to add a text box',
  searchInBook: 'Find in Book',
  searchInBookPlaceholder: 'Search typed or OCR text...',
  noMatchesInBook: 'No matching text in this notebook.',
  matchedOnPage: (num) => `Page ${num}`,
  templates: {
    blank: 'Blank',
    'ruled-wide': 'Wide Ruled',
    'ruled-narrow': 'Narrow Ruled',
    grid: 'Grid',
    dotted: 'Dotted',
    cornell: 'Cornell',
    planner: 'Planner',
    music: 'Music Staff',
  },
  paperColors: {
    white: 'White',
    warm: 'Warm',
    dark: 'Dark',
  },
  shapes: {
    line: 'Line',
    arrow: 'Arrow',
    rectangle: 'Rectangle',
    ellipse: 'Ellipse',
    triangle: 'Triangle',
  },
  featureStylus: 'Stylus Pressure & Palm Rejection',
  featurePdf: 'PDF Import & Freehand Markup',
  featureOcr: 'Handwriting-to-Text AI',
  featureCloud: 'Real-Time Cloud Sync',
  offlineBanner: 'You are offline — Changes stay cached locally and sync automatically.',
  sortUpdated: 'Last edited',
  sortTitle: 'Title A–Z',
  allFolders: 'All Folders',
  openNotebook: 'Open Notebook',
  savedNotice: 'Saved',
  readOnly: 'Read Only',
  readOnlyActiveBanner: 'Read-Only Mode — Tap Study Tape to peek',
  exitReadOnly: 'Edit',
  documentInfo: 'Document Info',
  docInfoType: 'Type',
  docInfoPages: 'Total Pages',
  docInfoBookmarks: 'Bookmarked Pages',
  docInfoOutlineCount: 'Outline Entries',
  docInfoAnnotations: 'Annotations Summary',
  docInfoCreated: 'Created',
  docInfoUpdated: 'Last Updated',
  renameDocument: 'Rename Document',
  copyPage: 'Copy Page',
  pastePage: 'Paste Page',
  pageCopiedNotice: 'Page copied to clipboard',
  pagePastedNotice: 'Page pasted',
  rotatePage: 'Rotate Page',
  rotateRight90: 'Rotate 90° Right',
  rotateLeft90: 'Rotate 90° Left',
  rotate180: 'Rotate 180°',
  rotateReset: 'Normal (0°)',
  addPageToOutline: 'Add page to Outline',
  editOutlineEntry: 'Edit Outline Title',
  removeOutlineEntry: 'Remove from Outline',
  outlineTabLabel: 'Outline',
  outlinePlaceholder: 'e.g. Chapter 5 — Neoplasia',
  noOutlineEntries: 'No pages added to Outline yet.',
  goToPage: 'Go to Page',
  goToPagePlaceholder: 'Page number...',
  pageOfTotal: (current, total) => `${current} of ${total}`,
  clearOrTrashSection: 'Clear or Trash Page',
  deleteSpecificItems: 'Delete Specific Items',
  deleteSpecificItemsDesc: 'Choose which item types to clear from the active page:',
  deleteSelectedBtn: 'Delete Selected',
  nothingSelected: 'Select at least one item type.',
  moveToTrash: 'Move to Trash',
  objectAlignmentSection: 'Object Alignment',
  alignObjects: 'Align Objects',
  settingsSection: 'Settings',
  showStickyNotes: 'Show Sticky Notes',
  scrollingDirection: 'Scrolling Direction',
  scrollVertical: 'Vertical',
  scrollHorizontal: 'Horizontal',
  toolbarCustomization: 'Toolbar Customization',
  toolbarCustomizationDesc: 'Choose which tools appear on the top bar and reorder them:',
  resetDefault: 'Reset Default',
  navShared: 'Shared',
  shareAndCollaborate: 'Share & Collaborate',
  shareModalTitle: 'Share Notebook',
  inviteByEmailLabel: 'Invite by Google account (email)',
  inviteEmailPlaceholder: 'name@gmail.com',
  inviteBtn: 'Invite',
  roleViewer: 'View Only',
  roleEditor: 'Can Edit',
  roleOwner: 'Owner',
  collaboratorsListTitle: 'People with access',
  noCollaboratorsYet: 'No collaborators invited yet.',
  removeAccess: 'Remove access',
  linkAccessTitle: 'Share via link',
  linkAccessOff: 'Private (Off)',
  linkAccessOffDesc: 'Only the owner and invited accounts can open this note.',
  linkAccessViewer: 'Anyone with link can view',
  linkAccessViewerDesc: 'Anyone with the link can read without signing in.',
  linkAccessEditor: 'Anyone with link can edit',
  linkAccessEditorDesc: 'Anyone with the link can collaborate after signing in with Google.',
  copyLink: 'Copy Link',
  linkCopiedNotice: 'Share link copied',
  regenerateLink: 'Reset Link',
  linkRegeneratedNotice: 'Previous link revoked and new link created',
  inviteSentNotice: 'Collaborator added',
  invalidEmailNotice: 'Please enter a valid email address.',
  cannotInviteSelfNotice: 'You already own this notebook.',
  sharedByLabel: (name) => `By ${name}`,
  emptySharedTitle: 'Nothing shared with you yet',
  emptySharedDesc: 'Notebooks shared to your Google account by others will appear here.',
  leaveSharedNote: 'Leave Shared Note',
  leaveSharedConfirm: 'Remove this notebook from your Shared list?',
  viewerModeBanner: 'View-Only Mode — Tap Study Tape to practice recall',
  signInToEditBanner: 'This link allows editing — Sign in with Google to collaborate live',
  signInToEditBtn: 'Sign in to Edit',
  signInShortBtn: 'Sign In',
  shareLinkNotFoundTitle: 'Shared link unavailable',
  shareLinkNotFoundDesc:
    'This link may have been turned off by the owner, reset, or is no longer valid.',
  backHomeBtn: 'Go to Kertas Library',
  liveActiveNow: (count) => `${count} online`,
  onPageNum: (num) => `Page ${num}`,
  sharedLabel: 'Shared',
  navTimeline: 'Timeline',
  timelineTitle: 'Task Timeline',
  timelineViewList: 'List',
  timelineViewCalendar: 'Calendar',
  newTask: 'New Task',
  editTask: 'Edit Task',
  deleteTaskConfirm: 'Delete this task from your Timeline?',
  taskTitleLabel: 'Task Title',
  taskTitlePlaceholder: 'e.g. Submit Chapter 5 Pathology Essay',
  taskDueDateLabel: 'Due Date',
  taskDueTimeLabel: 'Due Time',
  taskDueTimeOptionalHint: 'Optional (leave blank for all-day)',
  taskPriorityLabel: 'Priority',
  priorityHigh: 'High',
  priorityMedium: 'Medium',
  priorityLow: 'Low',
  taskNotesLabel: 'Notes',
  taskNotesPlaceholder: 'Details, page references, or reminders...',
  taskLinkLabel: 'Link to Library',
  taskLinkNone: 'Not linked',
  taskLinkNotebook: 'Notebook',
  taskLinkFolder: 'Folder',
  taskSelectNotebook: 'Choose a notebook...',
  taskSelectFolder: 'Choose a folder...',
  taskFilterActive: 'Active',
  taskFilterAll: 'All',
  taskFilterCompleted: 'Completed',
  taskFilterAllPriorities: 'All Priorities',
  taskSearchPlaceholder: 'Search tasks or notes...',
  bucketOverdue: 'Overdue',
  bucketToday: 'Today',
  bucketTomorrow: 'Tomorrow',
  bucketThisWeek: 'This Week',
  bucketUpcoming: 'Upcoming',
  bucketCompleted: 'Completed',
  summaryOverdue: 'Overdue',
  summaryToday: 'Due Today',
  summaryUpcoming: 'Upcoming',
  summaryDone: 'Done',
  emptyTimelineTitle: 'No tasks on your Timeline yet',
  emptyTimelineDesc: 'Add assignments with due dates and link them directly to your notebooks or folders to stay ahead of every deadline.',
  emptyDayTasks: 'No task deadlines on this date.',
  addTaskOnDate: 'Add on This Date',
  calendarTodayBtn: 'Today',
  allDayLabel: 'All day',
  daysOverdue: (days) => (days <= 0 ? 'Past due time' : `${days}d overdue`),
  daysLeft: (days) => (days === 1 ? 'Tomorrow' : `In ${days}d`),
  taskAddedNotice: 'Task added to Timeline',
  taskUpdatedNotice: 'Task updated',
  taskCompletedNotice: 'Task marked complete',
  taskReopenedNotice: 'Task reopened',
  taskDeletedNotice: 'Task deleted',
  markComplete: 'Mark complete',
  markIncomplete: 'Reopen task',
};

export const translations: Record<LanguageCode, Translations> = { id, en };
