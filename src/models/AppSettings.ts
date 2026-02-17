import mongoose from 'mongoose';

interface AppSettings {
  boardId: mongoose.Types.ObjectId;
  votesPerUser: number;
  minDiscussionMinutes: number;
  maxDiscussionMinutes: number;
  hideArchivedTopics: boolean;
}

const AppSettingsSchema = new mongoose.Schema<AppSettings>({
  boardId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Board',
    required: true,
    unique: true,
    index: true,
  },
  votesPerUser: {
    type: Number,
    required: true,
    default: 3,
    min: 1,
    max: 10,
  },
  minDiscussionMinutes: {
    type: Number,
    required: true,
    default: 1,
    min: 1,
    max: 59,
  },
  maxDiscussionMinutes: {
    type: Number,
    required: true,
    default: 10,
    min: 2,
    max: 60,
  },
  hideArchivedTopics: {
    type: Boolean,
    required: true,
    default: false,
  },
}, {
  timestamps: true,
});

// Ensure only one settings document per board
AppSettingsSchema.pre('save', async function() {
  if (this.isNew) {
    const count = await mongoose.models.AppSettings?.countDocuments({ boardId: this.boardId }) || 0;
    if (count > 0) {
      throw new Error('Settings already exist for this board');
    }
  }
});

export default mongoose.models.AppSettings || mongoose.model<AppSettings>('AppSettings', AppSettingsSchema);
