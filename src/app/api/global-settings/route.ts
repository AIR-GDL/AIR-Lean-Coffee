import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import GlobalSettingsModel, {
  GLOBAL_SETTINGS_KEY,
  getOrCreateGlobalSettings,
  toGlobalSettings,
} from '@/models/GlobalSettings';
import User from '@/models/User';
import type { GlobalSettings } from '@/types';

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

const EDITABLE_KEYS: (keyof GlobalSettings)[] = [
  'appName',
  'brandColor',
  'defaultVotesPerUser',
  'defaultDiscussionMinutes',
  'minDiscussionMinutes',
  'maxDiscussionMinutes',
  'wrappedSlideSeconds',
  'wrappedMusicEnabled',
];

type ValidationResult =
  | { error: string; value?: undefined }
  | { error?: undefined; value: GlobalSettings };

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

// Validates every field of the merged settings at the route boundary before anything is saved
function validateGlobalSettings(candidate: Record<keyof GlobalSettings, unknown>): ValidationResult {
  const {
    appName,
    brandColor,
    defaultVotesPerUser,
    defaultDiscussionMinutes,
    minDiscussionMinutes,
    maxDiscussionMinutes,
    wrappedSlideSeconds,
    wrappedMusicEnabled,
  } = candidate;

  if (typeof appName !== 'string' || appName.trim().length < 1 || appName.trim().length > 40) {
    return { error: 'appName must be between 1 and 40 characters' };
  }

  if (typeof brandColor !== 'string' || !HEX_COLOR_PATTERN.test(brandColor)) {
    return { error: 'brandColor must be a hex color like #005596' };
  }

  if (!isIntegerInRange(defaultVotesPerUser, 1, 10)) {
    return { error: 'defaultVotesPerUser must be an integer between 1 and 10' };
  }

  if (!isIntegerInRange(defaultDiscussionMinutes, 1, 60)) {
    return { error: 'defaultDiscussionMinutes must be an integer between 1 and 60' };
  }

  if (!isIntegerInRange(minDiscussionMinutes, 1, 59)) {
    return { error: 'minDiscussionMinutes must be an integer between 1 and 59' };
  }

  if (!isIntegerInRange(maxDiscussionMinutes, 2, 60)) {
    return { error: 'maxDiscussionMinutes must be an integer between 2 and 60' };
  }

  if (minDiscussionMinutes >= maxDiscussionMinutes) {
    return { error: 'minDiscussionMinutes must be less than maxDiscussionMinutes' };
  }

  if (defaultDiscussionMinutes < minDiscussionMinutes || defaultDiscussionMinutes > maxDiscussionMinutes) {
    return { error: 'defaultDiscussionMinutes must be between minDiscussionMinutes and maxDiscussionMinutes' };
  }

  if (!isIntegerInRange(wrappedSlideSeconds, 3, 20)) {
    return { error: 'wrappedSlideSeconds must be an integer between 3 and 20' };
  }

  if (typeof wrappedMusicEnabled !== 'boolean') {
    return { error: 'wrappedMusicEnabled must be true or false' };
  }

  return {
    value: {
      appName: appName.trim(),
      brandColor,
      defaultVotesPerUser,
      defaultDiscussionMinutes,
      minDiscussionMinutes,
      maxDiscussionMinutes,
      wrappedSlideSeconds,
      wrappedMusicEnabled,
    },
  };
}

export async function GET() {
  try {
    await connectDB();

    const settings = await getOrCreateGlobalSettings();

    return NextResponse.json(settings);
  } catch (error) {
    console.error('Failed to fetch global settings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch global settings' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectDB();

    const body: unknown = await request.json();

    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const payload = body as Record<string, unknown>;

    // Identity is sent by the client (no server session), so the admin check
    // below compares the role stored in MongoDB, not anything the client claims.
    const requestedByEmail = payload.requestedByEmail;

    if (typeof requestedByEmail !== 'string' || requestedByEmail.trim() === '') {
      return NextResponse.json(
        { error: 'requestedByEmail is required' },
        { status: 401 }
      );
    }

    const requester = await User.findOne({ email: requestedByEmail.toLowerCase().trim() });

    if (!requester || !requester.roles?.includes('admin')) {
      return NextResponse.json(
        { error: 'Only admins can change global settings' },
        { status: 403 }
      );
    }

    const current = await getOrCreateGlobalSettings();

    // Only the known fields can be changed; anything else in the body is ignored
    const candidate: Record<keyof GlobalSettings, unknown> = { ...current };
    for (const key of EDITABLE_KEYS) {
      if (payload[key] !== undefined) {
        candidate[key] = payload[key];
      }
    }

    const validation = validateGlobalSettings(candidate);

    if (!validation.value) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    const updated = await GlobalSettingsModel.findOneAndUpdate(
      { key: GLOBAL_SETTINGS_KEY },
      { $set: validation.value },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return NextResponse.json(toGlobalSettings(updated ?? validation.value));
  } catch (error) {
    console.error('Failed to update global settings:', error);
    return NextResponse.json(
      { error: 'Failed to update global settings' },
      { status: 500 }
    );
  }
}
