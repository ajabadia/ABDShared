export type NoticeSeverity = 'info' | 'success' | 'warning' | 'error';

export interface NoticeAction {
  id: string;
  label: string;
  run?: () => void;
  dismiss?: boolean;
}

export interface NoticeEntry {
  id: number;
  at: number;
  severity: NoticeSeverity;
  message: string;
  actions: string[];
  repeat?: boolean;
}

export interface LiveNotice {
  id: number;
  key: string;
  severity: NoticeSeverity;
  message: string;
  details: string[];
  actions: NoticeAction[];
  sticky: boolean;
  count: number;
  at: number;
}

export interface NoticeLog {
  add(entry: NoticeEntry): NoticeEntry;
  list(): NoticeEntry[];
  clear(): void;
}

export interface NoticeService {
  push(opts?: {
    severity?: NoticeSeverity;
    message?: string;
    details?: string[];
    actions?: NoticeAction[];
    sticky?: boolean;
  }): LiveNotice | null;
  dismiss(id: number): boolean;
  record(message: string, severity?: NoticeSeverity): NoticeEntry | null;
  reportLoadFailure(file: string, errors?: string[] | string, opts?: { onView?: () => void }): LiveNotice | null;
  list(): LiveNotice[];
  getLog(): NoticeEntry[];
  clearLog(): void;
  getRoot(): HTMLElement | null;
  destroy(): void;
}

export function createNoticeLog(limit?: number): NoticeLog;
export function createNoticeService(options?: {
  doc?: Document | null;
  host?: HTMLElement | null;
  autoHideMs?: number;
  maxVisible?: number;
  logLimit?: number;
  classPrefix?: string;
  rootClass?: string;
  now?: () => number;
  t?: (key: string, vars?: Record<string, unknown>) => string;
  messages?: Record<string, string>;
}): NoticeService;
