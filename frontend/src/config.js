export const config = {
  region: 'ap-south-1',
  cognito: {
    userPoolId: 'ap-south-1_fNwem6m9z',
    userPoolClientId: '77rtk53m9184i0lnsmjludi6ij',
    identityPoolId: '',
  },
  api: {
    baseUrl: 'https://x1z01zril5.execute-api.ap-south-1.amazonaws.com/prod',
  },
  tables: {
    households: 'dawai-sathi-households',
    members: 'dawai-sathi-members',
    medicines: 'dawai-sathi-medicines',
    doses: 'dawai-sathi-doses',
    alerts: 'dawai-sathi-alerts',
  },
  functions: {
    extractMedicine: 'dawai-sathi-extract-medicine',
    confirmMedicine: 'dawai-sathi-confirm-medicine',
    checkDuplicate: 'dawai-sathi-check-duplicate',
    pollyReadAloud: 'dawai-sathi-polly-read-aloud',
  },
  buckets: {
    photos: 'dawai-sathi-photos',
    audio: 'dawai-sathi-photos',
  },
  disclaimer:
    'Dawai Saathi is a reminder and organiser only — not medical advice. Always consult a doctor or pharmacist before combining medicines. The AI never guesses a dose; uncertain fields require your confirmation.',
};

export const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'hi', label: 'हिन्दी (Hindi)', flag: '🇮🇳' },
];

export const MEMBER_ROLES = [
  { value: 'child', label: 'Child', icon: '👶' },
  { value: 'adult', label: 'Adult', icon: '👨' },
  { value: 'elder', label: 'Elder', icon: '👵' },
];

export const USER_TYPES = [
  { value: 'household', label: 'Household / Family', icon: '🏠', description: 'Manage medicines for yourself and family members' },
  { value: 'doctor', label: 'Doctor', icon: '👨‍⚕️', description: 'Manage medicines for your patients' },
  { value: 'nurse', label: 'Nurse', icon: '👩‍⚕️', description: 'Manage medicines for your patients' },
];
