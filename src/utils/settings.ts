// Settings utility functions for managing app preferences

export type InvoiceFormat = 'invoice-date-timestamp' | 'unique-id' | 'sequential';

interface AppSettings {
  autoSaveEnabled: boolean;
  defaultCurrency: string;
  invoiceFormat: InvoiceFormat;
  sequentialNumber: number;
  invoicePrefix: string;
  ipfsMeshkitServerUrl?: string;
  /** @deprecated was ipfsMeshkitServerUrl before the HTTP bridge existed */
  ipfsKuboApiUrl?: string;
  ipfsGatewayUrl?: string;
}

const SETTINGS_KEY = "app_settings";

const defaultSettings: AppSettings = {
  autoSaveEnabled: false, // Default to disabled
  defaultCurrency: 'USD',
  invoiceFormat: 'sequential',
  sequentialNumber: 1,
  invoicePrefix: 'INV-',
  ipfsMeshkitServerUrl: '',
  ipfsGatewayUrl: 'http://127.0.0.1:8080/ipfs/'
};

export const getSettings = (): AppSettings => {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...defaultSettings, ...parsed };
    }
  } catch (error) {
    // Error loading settings, return defaults
  }
  return defaultSettings;
};

export const saveSettings = (settings: Partial<AppSettings>): void => {
  try {
    const currentSettings = getSettings();
    const newSettings = { ...currentSettings, ...settings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
  } catch (error) {
    // Error saving settings
  }
};

export const getAutoSaveEnabled = (): boolean => {
  return getSettings().autoSaveEnabled;
};

export const setAutoSaveEnabled = (enabled: boolean): void => {
  saveSettings({ autoSaveEnabled: enabled });
};

export const getDefaultCurrency = (): string => {
  return getSettings().defaultCurrency;
};

export const setDefaultCurrency = (currency: string): void => {
  saveSettings({ defaultCurrency: currency });
};

export const getInvoiceFormat = (): InvoiceFormat => {
  return getSettings().invoiceFormat;
};

export const setInvoiceFormat = (format: InvoiceFormat): void => {
  saveSettings({ invoiceFormat: format });
};

export const getSequentialNumber = (): number => {
  return getSettings().sequentialNumber;
};

export const setSequentialNumber = (num: number): void => {
  saveSettings({ sequentialNumber: num });
};

export const getInvoicePrefix = (): string => {
  return getSettings().invoicePrefix;
};

export const setInvoicePrefix = (prefix: string): void => {
  saveSettings({ invoicePrefix: prefix });
};

const DEFAULT_MESHKIT_SERVER_URL = "http://127.0.0.1:4100";

// Resolves the ipfs-server base URL. Blank in dev → /meshkit proxy.
export function normalizeMeshkitServerUrl(raw?: string): string {
  let trimmed = (raw ?? "").trim();

  // Old settings pointed at Kubo RPC or a dropped /kubo proxy.
  if (trimmed.includes(":5001") || /^\/kubo(\/|$)/.test(trimmed)) {
    trimmed = "";
  }

  if (!trimmed) {
    if (typeof import.meta !== "undefined" && import.meta.env?.DEV && typeof window !== "undefined") {
      return `${window.location.origin}/meshkit`;
    }
    return DEFAULT_MESHKIT_SERVER_URL;
  }

  if (trimmed.startsWith("/")) {
    if (typeof window !== "undefined" && window.location?.origin) {
      return new URL(trimmed, window.location.origin).href.replace(/\/$/, "");
    }
    return DEFAULT_MESHKIT_SERVER_URL;
  }

  return trimmed.replace(/\/$/, "");
}

/** @deprecated use normalizeMeshkitServerUrl */
export function normalizeKuboApiUrl(raw?: string): string {
  return normalizeMeshkitServerUrl(raw);
}

function resolveMeshkitServerFromSettings(settings: AppSettings): string {
  const legacy = settings.ipfsKuboApiUrl?.trim();
  const raw =
    settings.ipfsMeshkitServerUrl?.trim() ||
    (legacy && !legacy.includes(":5001") ? legacy : "");
  return normalizeMeshkitServerUrl(raw);
}

export const getIpfsSettings = () => {
  const settings = getSettings();
  return {
    ipfsMeshkitServerUrl: resolveMeshkitServerFromSettings(settings),
    ipfsGatewayUrl: settings.ipfsGatewayUrl || "http://127.0.0.1:8080/ipfs/",
  };
};

export const saveIpfsSettings = (ipfsSettings: {
  ipfsMeshkitServerUrl?: string;
  ipfsGatewayUrl?: string;
}): void => {
  saveSettings(ipfsSettings);
};

