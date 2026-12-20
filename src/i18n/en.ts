// English string catalogue. All user-visible text goes through `t()` (AGENTS.md section 6).
export const en = {
  'home.subtitle': 'Walking skeleton. Nothing to play yet.',
  'home.aboutButton': 'About and versions',
  'offline.preparing': 'Connect once to finish setting up for offline play.',
  'offline.ready': 'Ready to play offline',
  'offline.unsupported': 'Offline play is not available in this browser.',
  'update.available': 'Update available',
  'update.apply': 'Update now',
  'install.title': 'Install on iPhone or iPad',
  'install.steps':
    'Tap the Share button, then "Add to Home Screen". Open the app from the Home Screen.',
  'about.title': 'About and versions',
  'about.back': 'Back',
  'about.app': 'App version',
  'about.commit': 'Build commit',
  'about.protocol': 'Protocol version',
  'about.rules': 'Rules version',
  'about.saveFormat': 'Save format version',
  'about.platform': 'Platform',
  'about.target': 'Build target',
  'about.storage': 'Storage',
  'about.storagePersistent': 'Persistent',
  'about.storageNotPersistent': 'Not guaranteed persistent',
  'about.storageUnknown': 'Unknown',
  'about.codename': 'Hexlan is a working codename.',
} as const;

export type StringKey = keyof typeof en;
