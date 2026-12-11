import mongoose, { Document, Model, Schema } from 'mongoose';
import type { GlobalSettings } from '@/types';

export interface IGlobalSettings extends Document, GlobalSettings {
  key: string;
}

export const GLOBAL_SETTINGS_KEY = 'global';

export const GLOBAL_SETTINGS_DEFAULTS: GlobalSettings = {
  appName: 'Lean Coffee',
  brandColor: '#005596',
  defaultVotesPerUser: 3,
  defaultDiscussionMinutes: 5,
  minDiscussionMinutes: 1,
  maxDiscussionMinutes: 10,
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
  };
}

// Returns the singleton document, creating it with defaults on first read
export async function getOrCreateGlobalSettings(): Promise<GlobalSettings> {
  const doc = await GlobalSettingsModel.findOneAndUpdate(
    { key: GLOBAL_SETTINGS_KEY },
    { $setOnInsert: { key: GLOBAL_SETTINGS_KEY } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  return toGlobalSettings(doc ?? {});
}

export default GlobalSettingsModel;
