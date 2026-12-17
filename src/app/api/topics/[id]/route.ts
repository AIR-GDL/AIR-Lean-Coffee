import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { sanitizeLinkTitles, sanitizeTopicLinks } from '@/lib/topicLinks';
import { sanitizeTopicHtml } from '@/lib/richText';
import { requireSessionUser } from '@/lib/server/session';
import connectDB from '@/lib/mongodb';
import Topic from '@/models/Topic';
import User from '@/models/User';
import { EVENTS, triggerBoardEvent } from '@/lib/pusher-server';
import { isBoardMember } from '@/lib/boardAccess';
import { MAX_DISCUSSION_TIME_INCREASE_SECONDS } from '@/lib/discussionTime';

// Fields a member may change through the general update. Everything else is ignored.
const EDITABLE_TOPIC_FIELDS = ['title', 'description', 'links', 'linkTitles', 'archived'] as const;

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();

    const { id } = await params;
    const body = await request.json();

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: 'Topic not found' }, { status: 404 });
    }

    // Load the topic first so every change is checked against its board.
    const existingTopic = await Topic.findById(id).select('boardId').lean();

    if (!existingTopic) {
      return NextResponse.json(
        { error: 'Topic not found' },
        { status: 404 }
      );
    }

    if (!(await isBoardMember(existingTopic.boardId, session.user._id))) {
      return NextResponse.json({ error: 'Only board members can do this' }, { status: 403 });
    }

    // Check if this is a vote action
    if (body.action === 'VOTE') {
      // The voter is the signed-in user, never an email sent by the browser.
      const userEmailLower = session.user.email;

      // Load the user document, which is saved below when votes change.
      const user = await User.findById(session.user._id);

      if (!user) {
        return NextResponse.json(
          { error: 'User not found' },
          { status: 404 }
        );
      }

      // Find topic
      const topic = await Topic.findById(id);

      if (!topic) {
        return NextResponse.json(
          { error: 'Topic not found' },
          { status: 404 }
        );
      }

      // Check if user already voted on this topic (toggle vote)
      const hasVoted = topic.votedBy.includes(userEmailLower);

      if (hasVoted) {
        // Remove vote (toggle off) - always allowed
        topic.votes -= 1;
        topic.votedBy = topic.votedBy.filter(email => email !== userEmailLower);
        await topic.save();

        // Return vote to user
        user.votesRemaining += 1;
        await user.save();
      } else {
        // Add vote (toggle on) - only if votes remaining
        if (user.votesRemaining <= 0) {
          return NextResponse.json(
            { error: 'No votes remaining' },
            { status: 400 }
          );
        }

        topic.votes += 1;
        topic.votedBy.push(userEmailLower);
        await topic.save();

        // Decrement user's remaining votes
        user.votesRemaining -= 1;
        await user.save();
      }

      await triggerBoardEvent(topic.boardId, EVENTS.TOPIC_UPDATED, { topicId: id });
      await triggerBoardEvent(topic.boardId, EVENTS.USER_UPDATED, { userId: user._id.toString() });

      return NextResponse.json({ topic, user }, { status: 200 });
    }

    // Check if this is a status change
    if (body.status) {
      const { status, discussionStartTime, discussionDurationMinutes, discussionExtraSeconds } = body;
      const MAX_EXTRA_SECONDS = 60 * 60;
      if (
        discussionExtraSeconds !== undefined &&
        discussionExtraSeconds !== null &&
        (typeof discussionExtraSeconds !== 'number' ||
          !Number.isInteger(discussionExtraSeconds) ||
          discussionExtraSeconds < 1 ||
          discussionExtraSeconds > MAX_EXTRA_SECONDS)
      ) {
        return NextResponse.json({ error: `discussionExtraSeconds must be 1 to ${MAX_EXTRA_SECONDS} or null` }, { status: 400 });
      }
      if (
        body.totalTimeDiscussed !== undefined &&
        (typeof body.totalTimeDiscussed !== 'number' || !Number.isFinite(body.totalTimeDiscussed) || body.totalTimeDiscussed < 0)
      ) {
        return NextResponse.json({ error: 'totalTimeDiscussed must be a non-negative number' }, { status: 400 });
      }

      if (!['to-discuss', 'discussing', 'discussed'].includes(status)) {
        return NextResponse.json(
          { error: 'Invalid status value' },
          { status: 400 }
        );
      }

      const topic = await Topic.findById(id);

      if (!topic) {
        return NextResponse.json(
          { error: 'Topic not found' },
          { status: 404 }
        );
      }

      // One update may only bank one round of discussion time, never hours at once.
      if (
        body.totalTimeDiscussed !== undefined &&
        body.totalTimeDiscussed - (topic.totalTimeDiscussed ?? 0) > MAX_DISCUSSION_TIME_INCREASE_SECONDS
      ) {
        return NextResponse.json(
          { error: `totalTimeDiscussed can grow by at most ${MAX_DISCUSSION_TIME_INCREASE_SECONDS} seconds per update` },
          { status: 400 }
        );
      }

      // If changing to 'discussed', return votes to users and set discussedAt
      if (status === 'discussed' && topic.status !== 'discussed') {
        // Return votes to all users who voted on this topic
        if (topic.votedBy && topic.votedBy.length > 0) {
          await User.updateMany(
            { email: { $in: topic.votedBy } },
            { $inc: { votesRemaining: 1 } }
          );
        }

        // Set discussedAt timestamp
        topic.discussedAt = new Date();
      }

      // Update status
      topic.status = status;

      // Extra time only applies to the running discussion: a fresh start or a
      // finished topic clears it, and an add-time request sets it.
      if (status !== 'discussing') {
        topic.discussionExtraSeconds = null;
      } else if (discussionStartTime !== undefined) {
        topic.discussionExtraSeconds = typeof discussionExtraSeconds === 'number' ? discussionExtraSeconds : null;
      }
      
      // Update discussionStartTime if provided (when changing to 'discussing')
      if (discussionStartTime !== undefined) {
        // Handle both ISO string and Date formats
        if (typeof discussionStartTime === 'string') {
          topic.discussionStartTime = new Date(discussionStartTime);
        } else if (typeof discussionStartTime === 'number') {
          topic.discussionStartTime = new Date(discussionStartTime);
        } else {
          topic.discussionStartTime = discussionStartTime;
        }
      }
      
      // Update discussionDurationMinutes if provided (when changing to 'discussing')
      let durationChanged = false;
      if (discussionDurationMinutes !== undefined) {
        if (topic.discussionDurationMinutes !== discussionDurationMinutes) {
          durationChanged = true;
        }
        topic.discussionDurationMinutes = discussionDurationMinutes;
      }
      
      // Update totalTimeDiscussed if provided
      if (body.totalTimeDiscussed !== undefined) {
        topic.totalTimeDiscussed = body.totalTimeDiscussed;
      }
      
      await topic.save();

      // Trigger appropriate Pusher events based on status change
      if (status === 'discussing' && discussionStartTime) {
        await triggerBoardEvent(topic.boardId, EVENTS.DISCUSSION_STARTED, {
          topicId: id,
          startTime: new Date(discussionStartTime).getTime(),
          durationMinutes: topic.discussionDurationMinutes,
          extraSeconds: topic.discussionExtraSeconds ?? null,
        });
      } else if (status === 'discussed') {
        await triggerBoardEvent(topic.boardId, EVENTS.DISCUSSION_FINISHED, { topicId: id });
      }

      await triggerBoardEvent(topic.boardId, EVENTS.TOPIC_UPDATED, { topicId: id });

      return NextResponse.json(topic, { status: 200 });
    }

    // General update: only whitelisted fields are written. Board, author, votes and votedBy
    // can never change through this route, and any other body field is ignored.
    const update: Record<string, unknown> = {};
    for (const field of EDITABLE_TOPIC_FIELDS) {
      if (body[field] !== undefined) update[field] = body[field];
    }

    if (update.title !== undefined && (typeof update.title !== 'string' || update.title.trim().length === 0)) {
      return NextResponse.json({ error: 'title must be a non-empty string' }, { status: 400 });
    }
    if (update.archived !== undefined && typeof update.archived !== 'boolean') {
      return NextResponse.json({ error: 'archived must be true or false' }, { status: 400 });
    }

    if (typeof update.description === 'string') update.description = sanitizeTopicHtml(update.description);
    if (update.links !== undefined) update.links = sanitizeTopicLinks(update.links);
    if (body.linkTitles !== undefined) {
      const linksForTitles = (update.links as string[] | undefined) ?? (await Topic.findById(id).select('links').lean())?.links ?? [];
      update.linkTitles = sanitizeLinkTitles(body.linkTitles, linksForTitles);
    } else if (update.links !== undefined) {
      const existing = (await Topic.findById(id).select('linkTitles').lean())?.linkTitles ?? [];
      update.linkTitles = sanitizeLinkTitles(existing, update.links as string[]);
    }
    const topic = await Topic.findByIdAndUpdate(
      id,
      update,
      { returnDocument: 'after', runValidators: true }
    );

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic not found' },
        { status: 404 }
      );
    }

    await triggerBoardEvent(topic.boardId, EVENTS.TOPIC_UPDATED, { topicId: id });

    return NextResponse.json(topic, { status: 200 });
  } catch (error) {
    console.error('Error in PUT /api/topics/[id]:', error);
    return NextResponse.json(
      { error: 'Failed to update topic', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: 'Topic not found' }, { status: 404 });
    }

    // Check the topic's board before deleting anything.
    const existingTopic = await Topic.findById(id).select('boardId').lean();

    if (!existingTopic) {
      return NextResponse.json(
        { error: 'Topic not found' },
        { status: 404 }
      );
    }

    if (!(await isBoardMember(existingTopic.boardId, session.user._id))) {
      return NextResponse.json({ error: 'Only board members can do this' }, { status: 403 });
    }

    const topic = await Topic.findByIdAndDelete(id);

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic not found' },
        { status: 404 }
      );
    }

    await triggerBoardEvent(topic.boardId, EVENTS.TOPIC_DELETED, { topicId: id });

    return NextResponse.json(
      { message: 'Topic deleted successfully', topic },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error in DELETE /api/topics/[id]:', error);
    return NextResponse.json(
      { error: 'Failed to delete topic', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
