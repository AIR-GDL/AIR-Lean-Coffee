import mongoose, { Document, Model, Schema } from 'mongoose';

export interface ITopic extends Document {
  boardId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  links: string[]; // External links for the topic (http/https only)
  linkTitles: { url: string; title: string }[]; // Optional display text per link
  author: string;
  votes: number;
  votedBy: string[]; // Array of user emails who voted
  status: 'to-discuss' | 'discussing' | 'discussed';
  archived: boolean; // Whether the topic has been archived
  createdAt: Date;
  discussedAt?: Date;
  discussionStartTime?: Date; // ISO date when discussion started (for timer recovery)
  discussionDurationMinutes?: number; // Duration in minutes when discussion started (for timer recovery)
  discussionExtraSeconds?: number | null; // Extra time added after the timer ran out, counted from discussionStartTime
  totalTimeDiscussed: number; // Total discussion time in seconds
  finalVotes?: {
    against: number;
    neutral: number;
    favor: number;
  }; // Final voting results when timer expires
  wikiCollectionId?: mongoose.Types.ObjectId | null; // Wiki collection the topic is filed under
  wikiNotes?: string; // Sanitized HTML with outcomes and takeaways for the wiki
  wikiUpdatedAt?: Date;
  wikiUpdatedBy?: string;
}

const TopicSchema = new Schema<ITopic>({
  boardId: {
    type: Schema.Types.ObjectId,
    ref: 'Board',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
  },
  description: {
    type: String,
    required: false,
  },
  links: {
    type: [String],
    default: [],
  },
  linkTitles: {
    type: [{ url: { type: String, required: true }, title: { type: String, required: true }, _id: false }],
    default: [],
  },
  author: {
    type: String,
    required: [true, 'Author is required'],
  },
  votes: {
    type: Number,
    default: 0,
  },
  votedBy: {
    type: [String],
    default: [],
  },
  status: {
    type: String,
    enum: ['to-discuss', 'discussing', 'discussed'],
    default: 'to-discuss',
  },
  archived: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  discussedAt: {
    type: Date,
  },
  discussionStartTime: {
    type: Date,
  },
  discussionDurationMinutes: {
    type: Number,
  },
  discussionExtraSeconds: {
    type: Number,
    default: null,
  },
  totalTimeDiscussed: {
    type: Number,
    default: 0,
  },
  finalVotes: {
    against: {
      type: Number,
      default: 0,
    },
    neutral: {
      type: Number,
      default: 0,
    },
    favor: {
      type: Number,
      default: 0,
    },
  },
  wikiCollectionId: {
    type: Schema.Types.ObjectId,
    ref: 'WikiCollection',
    default: null,
    index: true,
  },
  wikiNotes: {
    type: String,
    default: '',
  },
  wikiUpdatedAt: {
    type: Date,
  },
  wikiUpdatedBy: {
    type: String,
  },
});

// Prevent model recompilation in development
const Topic: Model<ITopic> = mongoose.models.Topic || mongoose.model<ITopic>('Topic', TopicSchema);

export default Topic;
