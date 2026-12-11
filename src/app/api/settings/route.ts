import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import AppSettings from '@/models/AppSettings';
import { getOrCreateGlobalSettings } from '@/models/GlobalSettings';

interface AppSettingsData {
  boardId?: string;
  votesPerUser: number;
  minDiscussionMinutes: number;
  maxDiscussionMinutes: number;
  hideArchivedTopics: boolean;
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const boardId = searchParams.get('boardId');

    if (!boardId) {
      return NextResponse.json(
        { error: 'boardId query parameter is required' },
        { status: 400 }
      );
    }

    // Get settings for this board
    const settings = await AppSettings.findOne({ boardId });

    if (!settings) {
      // Seed board defaults from the global settings
      const globalSettings = await getOrCreateGlobalSettings();
      const defaultSettings: AppSettingsData = {
        votesPerUser: globalSettings.defaultVotesPerUser,
        minDiscussionMinutes: globalSettings.minDiscussionMinutes,
        maxDiscussionMinutes: globalSettings.maxDiscussionMinutes,
        hideArchivedTopics: false,
      };
      return NextResponse.json(defaultSettings);
    }

    // Convert to plain object and remove MongoDB fields
    const settingsData = {
      votesPerUser: settings.votesPerUser,
      minDiscussionMinutes: settings.minDiscussionMinutes,
      maxDiscussionMinutes: settings.maxDiscussionMinutes,
      hideArchivedTopics: settings.hideArchivedTopics,
    };

    return NextResponse.json(settingsData);
  } catch (error) {
    console.error('Failed to fetch app settings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const settingsData: AppSettingsData = await request.json();

    // Validate settings
    if (
      typeof settingsData.votesPerUser !== 'number' ||
      typeof settingsData.minDiscussionMinutes !== 'number' ||
      typeof settingsData.maxDiscussionMinutes !== 'number' ||
      typeof settingsData.hideArchivedTopics !== 'boolean' ||
      settingsData.votesPerUser < 1 ||
      settingsData.votesPerUser > 10 ||
      settingsData.minDiscussionMinutes < 1 ||
      settingsData.maxDiscussionMinutes > 60 ||
      settingsData.minDiscussionMinutes >= settingsData.maxDiscussionMinutes
    ) {
      return NextResponse.json(
        { error: 'Invalid settings data' },
        { status: 400 }
      );
    }

    const boardId = settingsData.boardId;

    if (!boardId) {
      return NextResponse.json(
        { error: 'boardId is required' },
        { status: 400 }
      );
    }

    // Find existing settings for this board or create new one
    let settings = await AppSettings.findOne({ boardId });

    if (settings) {
      // Update existing settings
      settings.votesPerUser = settingsData.votesPerUser;
      settings.minDiscussionMinutes = settingsData.minDiscussionMinutes;
      settings.maxDiscussionMinutes = settingsData.maxDiscussionMinutes;
      settings.hideArchivedTopics = settingsData.hideArchivedTopics;
      await settings.save();
    } else {
      // Create new settings document for this board
      settings = await AppSettings.create({ ...settingsData, boardId });
    }

    return NextResponse.json({ message: 'Settings saved successfully' });
  } catch (error) {
    console.error('Failed to save app settings:', error);
    return NextResponse.json(
      { error: 'Failed to save settings' },
      { status: 500 }
    );
  }
}
