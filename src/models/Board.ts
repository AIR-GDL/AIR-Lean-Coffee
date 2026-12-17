import mongoose, { Document, Model, Schema } from 'mongoose';
import { nanoid } from 'nanoid';

export interface IBoard extends Document {
  slug: string;
  /** Earlier links that still resolve to this board, newest first, capped at 10. */
  previousSlugs: string[];
  name: string;
  password?: string;
  createdBy: mongoose.Types.ObjectId;
  admins: mongoose.Types.ObjectId[];
  members: mongoose.Types.ObjectId[];
  /** Lowercased email domains allowed to join. An empty list allows anyone. */
  allowedEmailDomains: string[];
  createdAt: Date;
  updatedAt: Date;
}

const BoardSchema = new Schema<IBoard>({
  slug: {
    type: String,
    required: true,
    unique: true,
    default: () => nanoid(10),
    index: true,
  },
  previousSlugs: {
    type: [String],
    default: [],
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Board name is required'],
    trim: true,
  },
  password: {
    type: String,
    required: false,
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  admins: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  members: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  allowedEmailDomains: {
    type: [String],
    default: [],
  },
}, {
  timestamps: true,
});

const Board: Model<IBoard> = mongoose.models.Board || mongoose.model<IBoard>('Board', BoardSchema);

export default Board;
