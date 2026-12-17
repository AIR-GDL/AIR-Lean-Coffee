import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IWikiCollection extends Document {
  boardId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  /** One of the wiki color keys used for the collection's dot. */
  color: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const WIKI_COLLECTION_COLORS = ['blue', 'amber', 'emerald', 'rose', 'violet', 'cyan', 'slate'] as const;

const WikiCollectionSchema = new Schema<IWikiCollection>(
  {
    boardId: {
      type: Schema.Types.ObjectId,
      ref: 'Board',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Collection name is required'],
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 280,
    },
    color: {
      type: String,
      enum: WIKI_COLLECTION_COLORS,
      default: 'blue',
    },
    createdBy: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);

WikiCollectionSchema.index({ boardId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

// Prevent model recompilation in development
const WikiCollection: Model<IWikiCollection> =
  mongoose.models.WikiCollection || mongoose.model<IWikiCollection>('WikiCollection', WikiCollectionSchema);

export default WikiCollection;
