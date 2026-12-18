/**
 * Manufacturer-specific battery tips for Android phones.
 *
 * Many Android manufacturers stop background alarms and notifications unless the
 * user exempts the app from battery optimisation. These strings are shown during
 * onboarding and in Settings. Keep the language plain and non-technical.
 */

export type OemKey = 'xiaomi' | 'tecno' | 'infinix' | 'samsung' | 'oppo' | 'vivo' | 'huawei';

export interface OemTip {
  key: OemKey;
  /** Manufacturer names as returned by expo-device Device.manufacturer. */
  matches: readonly string[];
  title: string;
  steps: readonly string[];
}

export const OEM_TIPS: readonly OemTip[] = [
  {
    key: 'xiaomi',
    matches: ['xiaomi', 'redmi', 'poco', 'blackshark'],
    title: 'Xiaomi, Redmi, or POCO',
    steps: [
      'Open Settings > Apps > Manage apps > Dosewell.',
      'Turn on Autostart.',
      'Tap Battery saver and choose No restrictions.',
      'Open Recent apps, pull Dosewell down, and tap the lock icon.',
    ],
  },
  {
    key: 'tecno',
    matches: ['tecno'],
    title: 'Tecno',
    steps: [
      'Open Phone Manager > App freezer and make sure Dosewell is not frozen.',
      'Open Settings > Apps > Dosewell > Battery and choose Unrestricted.',
      'Open Recent apps, touch the Dosewell card and choose Lock.',
    ],
  },
  {
    key: 'infinix',
    matches: ['infinix'],
    title: 'Infinix',
    steps: [
      'Open Phone Master > Power saving and allow Dosewell to run in the background.',
      'Open Settings > Apps > Dosewell > Battery and choose Unrestricted.',
      'Open Recent apps and lock the Dosewell card.',
    ],
  },
  {
    key: 'samsung',
    matches: ['samsung'],
    title: 'Samsung',
    steps: [
      'Open Settings > Battery > Background usage limits.',
      'Make sure Dosewell is not in Sleeping apps or Deep sleeping apps.',
      'Open Settings > Apps > Dosewell > Battery and choose Unrestricted.',
    ],
  },
  {
    key: 'oppo',
    matches: ['oppo', 'realme', 'oneplus'],
    title: 'Oppo, Realme, or OnePlus',
    steps: [
      'Open Settings > Battery > More settings > Optimise battery use and choose Don\u2019t optimise for Dosewell.',
      'Open Settings > Apps > Dosewell and turn on Allow auto launch.',
      'Open Recent apps and lock the Dosewell card.',
    ],
  },
  {
    key: 'vivo',
    matches: ['vivo', 'iqoo'],
    title: 'Vivo or iQOO',
    steps: [
      'Open Settings > Battery > Background power consumption management and allow Dosewell.',
      'Open Settings > Apps > Dosewell and turn on Autostart.',
      'Open Recent apps and lock the Dosewell card.',
    ],
  },
  {
    key: 'huawei',
    matches: ['huawei', 'honor'],
    title: 'Huawei or Honor',
    steps: [
      'Open Settings > Battery > App launch, find Dosewell, and turn off Manage automatically.',
      'Turn on Auto-launch, Secondary launch, and Run in background.',
      'Open Recent apps and lock the Dosewell card.',
    ],
  },
];

/**
 * Returns the matching OEM tip for a manufacturer string, or null when the
 * manufacturer has no tailored entry. Matching is case-insensitive and handles
 * compound names such as "Xiaomi Communications".
 */
export function getOemTip(manufacturer: string | null | undefined): OemTip | null {
  if (!manufacturer) return null;
  const lower = manufacturer.toLowerCase();
  for (const tip of OEM_TIPS) {
    if (tip.matches.some((m) => lower.includes(m))) return tip;
  }
  return null;
}

/** Generic advice for Android phones without a tailored entry. */
export const GENERIC_BATTERY_TIP: OemTip = {
  key: 'xiaomi',
  matches: [],
  title: 'Android battery settings',
  steps: [
    'Open Settings > Apps > Dosewell > Battery and choose Unrestricted, if your phone offers it.',
    'If reminders arrive late, open your phone maker\u2019s battery or autostart settings and allow Dosewell to run in the background.',
  ],
};
