import User from '@/models/User';
import { buildNameByEmail, normalizeEmail } from '@/lib/wrapped';

/**
 * Display names for the people who voted, keyed by normalized email. Voters are
 * looked up in the users collection, not only among current members, so people who
 * left the board still show their name. The lookup ignores letter case.
 */
export async function findNameByEmail(
  voterEmails: string[],
  members: { name: string; email: string }[],
): Promise<Map<string, string>> {
  const wanted = [...new Set(voterEmails.map(normalizeEmail).filter(Boolean))];
  const voters = wanted.length
    ? await User.find({ email: { $in: wanted } })
        .collation({ locale: 'en', strength: 2 })
        .select('name email')
        .lean()
    : [];
  return buildNameByEmail([...voters, ...members]);
}
