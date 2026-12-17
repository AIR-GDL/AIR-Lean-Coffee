import mongoose, { Document, Model, Schema } from 'mongoose';
import { DEFAULT_BRAND_COLOR, isHexColor } from '@/lib/brand';
import type { GlobalSettings, SignupPolicySettings } from '@/types';

export interface IGlobalSettings extends Document, GlobalSettings, SignupPolicySettings {
  key: string;
}

export const GLOBAL_SETTINGS_KEY = 'global';

export const GLOBAL_SETTINGS_DEFAULTS: GlobalSettings = {
  appName: 'Lean Coffee',
  brandColor: DEFAULT_BRAND_COLOR,
  defaultVotesPerUser: 3,
  defaultDiscussionMinutes: 5,
  minDiscussionMinutes: 1,
  maxDiscussionMinutes: 10,
  wrappedSlideSeconds: 7,
  wrappedMusicEnabled: true,
};

const GlobalSettingsSchema = new Schema<IGlobalSettings>({
  key: {
    type: String,
    required: true,
    unique: true,
    default: GLOBAL_SETTINGS_KEY,
  },
  appName: {
    type: String,
    default: GLOBAL_SETTINGS_DEFAULTS.appName,
    trim: true,
    minlength: 1,
    maxlength: 40,
  },
  brandColor: {
    type: String,
    default: GLOBAL_SETTINGS_DEFAULTS.brandColor,
    match: /^#[0-9a-fA-F]{6}$/,
  },
  defaultVotesPerUser: {
    type: Number,
    default: GLOBAL_SETTINGS_DEFAULTS.defaultVotesPerUser,
    min: 1,
    max: 10,
  },
  defaultDiscussionMinutes: {
    type: Number,
    default: GLOBAL_SETTINGS_DEFAULTS.defaultDiscussionMinutes,
    min: 1,
    max: 60,
  },
  minDiscussionMinutes: {
    type: Number,
    default: GLOBAL_SETTINGS_DEFAULTS.minDiscussionMinutes,
    min: 1,
    max: 59,
  },
  maxDiscussionMinutes: {
    type: Number,
    default: GLOBAL_SETTINGS_DEFAULTS.maxDiscussionMinutes,
    min: 2,
    max: 60,
  },
  wrappedSlideSeconds: {
    type: Number,
    default: GLOBAL_SETTINGS_DEFAULTS.wrappedSlideSeconds,
    min: 3,
    max: 20,
  },
  wrappedMusicEnabled: {
    type: Boolean,
    default: GLOBAL_SETTINGS_DEFAULTS.wrappedMusicEnabled,
  },
  signupAllowedDomains: {
    type: [String],
    default: [],
  },
}, {
  timestamps: true,
});

// Prevent model recompilation in development
const GlobalSettingsModel: Model<IGlobalSettings> =
  mongoose.models.GlobalSettings || mongoose.model<IGlobalSettings>('GlobalSettings', GlobalSettingsSchema);

// Pick only the public fields so callers never see Mongo metadata
export function toGlobalSettings(source: Partial<GlobalSettings>): GlobalSettings {
  return {
    appName: source.appName ?? GLOBAL_SETTINGS_DEFAULTS.appName,
    brandColor: source.brandColor ?? GLOBAL_SETTINGS_DEFAULTS.brandColor,
    defaultVotesPerUser: source.defaultVotesPerUser ?? GLOBAL_SETTINGS_DEFAULTS.defaultVotesPerUser,
    defaultDiscussionMinutes: source.defaultDiscussionMinutes ?? GLOBAL_SETTINGS_DEFAULTS.defaultDiscussionMinutes,
    minDiscussionMinutes: source.minDiscussionMinutes ?? GLOBAL_SETTINGS_DEFAULTS.minDiscussionMinutes,
    maxDiscussionMinutes: source.maxDiscussionMinutes ?? GLOBAL_SETTINGS_DEFAULTS.maxDiscussionMinutes,
    wrappedSlideSeconds: source.wrappedSlideSeconds ?? GLOBAL_SETTINGS_DEFAULTS.wrappedSlideSeconds,
    wrappedMusicEnabled: source.wrappedMusicEnabled ?? GLOBAL_SETTINGS_DEFAULTS.wrappedMusicEnabled,
  };
}

// Returns the singleton document, creating it with defaults on first read
export async function getOrCreateGlobalSettings(): Promise<GlobalSettings> {
  const doc = await GlobalSettingsModel.findOneAndUpdate(
    { key: GLOBAL_SETTINGS_KEY },
    { $setOnInsert: { key: GLOBAL_SETTINGS_KEY } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  ).lean();

  return toGlobalSettings(doc ?? {});
}

// Returns the normalized sign-up domain allowlist. An empty list means any domain may sign up
export async function getSignupAllowedDomains(): Promise<string[]> {
  const doc = await GlobalSettingsModel.findOne({ key: GLOBAL_SETTINGS_KEY })
    .select('signupAllowedDomains')
    .lean();

  return (doc?.signupAllowedDomains ?? [])
    .map((domain) => domain.trim().toLowerCase())
    .filter((domain) => domain.length > 0);
}

// Returns the brand color for server-rendered content such as emails
export async function getBrandColor(): Promise<string> {
  const doc = await GlobalSettingsModel.findOne({ key: GLOBAL_SETTINGS_KEY }).select('brandColor').lean();
  const color = doc?.brandColor;

  return color && isHexColor(color) ? color.toLowerCase() : DEFAULT_BRAND_COLOR;
}

export default GlobalSettingsModel;
