import {
  users, forumThreads, forumComments, forumReactions,
  forumPollOptions, forumPollVotes,
  announcements, clubOfficers, clubSponsors, clubInfo,
  historyEvents, leagues, leagueEvents,
  leaguePlayers, leagueResults, leagueStandings, scrapeLog, hitCounter, transactions, transactionCategories,
  kanbanBuckets, kanbanItems, kanbanItemAssignees, kanbanSubtasks,
  kanbanLabels, kanbanItemLabels, kanbanAttachments,
  membershipApplications, shirtInventory, pdgaPlayerEvents, passwordResetTokens,
  marketplaceListings, marketplaceRequests, marketplaceRequestMessages,
  type User, type InsertUser, type InsertMembershipApplication, type ShirtInventoryItem, type PdgaPlayerEvent,
  type MarketplaceListing, type MarketplaceListingWithSeller, type MarketplaceRequestWithListing, type MarketplaceRequestMessageWithSender,
  CLUB_SHIRT_INVENTORY_SOURCE
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, gte, lt, ilike, or, sql } from "drizzle-orm";
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export async function comparePassword(supplied: string, stored: string): Promise<boolean> {
  const [hashed, salt] = stored.split(".");
  const buf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return buf.toString("hex") === hashed;
}

export const storage = {
  async getUser(id: number) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async getUserByUsername(username: string) {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  },

  async getUserByUdiscUsername(udiscUsername: string) {
    const [user] = await db.select().from(users).where(eq(users.udiscUsername, udiscUsername));
    return user;
  },

  async linkLeaguePlayersByUdiscUsername(userId: number, udiscUsername: string) {
    await db.update(leaguePlayers)
      .set({ userId })
      .where(eq(leaguePlayers.udiscName, udiscUsername));
  },

  async unlinkLeaguePlayersFromUser(userId: number) {
    await db.update(leaguePlayers)
      .set({ userId: null })
      .where(eq(leaguePlayers.userId, userId));
  },

  async createUser(data: InsertUser) {
    const hashedPassword = await hashPassword(data.password);
    const [user] = await db.insert(users).values({ ...data, password: hashedPassword }).returning();
    return user;
  },

  async updateUser(id: number, data: Partial<User>) {
    const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return user;
  },

  async getUserByEmail(email: string) {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  },

  async createPasswordResetToken(userId: number, token: string, expiresAt: Date) {
    await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
    const [row] = await db.insert(passwordResetTokens).values({ userId, token, expiresAt }).returning();
    return row;
  },

  async getPasswordResetToken(token: string) {
    const [row] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.token, token));
    return row;
  },

  async deletePasswordResetToken(token: string) {
    await db.delete(passwordResetTokens).where(eq(passwordResetTokens.token, token));
  },

  async deleteExpiredPasswordResetTokens() {
    await db.delete(passwordResetTokens).where(lt(passwordResetTokens.expiresAt, new Date()));
  },

  async getAllUsers() {
    return db.select().from(users).orderBy(users.username);
  },

  async getThreads() {
    const threads = await db.select().from(forumThreads).orderBy(desc(forumThreads.isPinned), desc(forumThreads.createdAt));
    const result = [];
    for (const t of threads) {
      const author = await this.getUser(t.authorId);
      const comments = await db.select().from(forumComments).where(eq(forumComments.threadId, t.id));
      const likes = await db.select().from(forumReactions).where(and(eq(forumReactions.threadId, t.id), eq(forumReactions.type, "like")));
      const dislikes = await db.select().from(forumReactions).where(and(eq(forumReactions.threadId, t.id), eq(forumReactions.type, "dislike")));
      result.push({
        ...t,
        author: author?.displayName || author?.username || "Unknown",
        authorProfilePicture: author?.profilePicture || null,
        commentCount: comments.length,
        likes: likes.length,
        dislikes: dislikes.length,
        hasPoll: !!t.pollQuestion,
      });
    }
    return result;
  },

  async getThread(id: number, userId?: number) {
    const [t] = await db.select().from(forumThreads).where(eq(forumThreads.id, id));
    if (!t) return null;
    const author = await this.getUser(t.authorId);
    const likes = await db.select().from(forumReactions).where(and(eq(forumReactions.threadId, t.id), eq(forumReactions.type, "like")));
    const dislikes = await db.select().from(forumReactions).where(and(eq(forumReactions.threadId, t.id), eq(forumReactions.type, "dislike")));
    let userReaction = null;
    if (userId) {
      const [r] = await db.select().from(forumReactions).where(and(eq(forumReactions.threadId, t.id), eq(forumReactions.userId, userId)));
      userReaction = r?.type || null;
    }
    const comments = await db.select().from(forumComments).where(eq(forumComments.threadId, t.id));
    return {
      ...t,
      author: author?.displayName || author?.username || "Unknown",
      authorProfilePicture: author?.profilePicture || null,
      commentCount: comments.length,
      likes: likes.length,
      dislikes: dislikes.length,
      userReaction,
    };
  },

  async createThread(data: { title: string; content: string; authorId: number; attachments?: string[]; pollQuestion?: string }) {
    const [thread] = await db.insert(forumThreads).values(data).returning();
    return thread;
  },

  async updateThread(id: number, data: { title?: string; content?: string }) {
    const [thread] = await db.update(forumThreads).set({ ...data, updatedAt: new Date() }).where(eq(forumThreads.id, id)).returning();
    return thread;
  },

  async deleteThread(id: number) {
    await db.delete(forumThreads).where(eq(forumThreads.id, id));
  },

  async getComments(threadId: number, userId?: number) {
    const comments = await db.select().from(forumComments).where(eq(forumComments.threadId, threadId)).orderBy(forumComments.createdAt);
    const result = [];
    for (const c of comments) {
      const author = await this.getUser(c.authorId);
      const likes = await db.select().from(forumReactions).where(and(eq(forumReactions.commentId, c.id), eq(forumReactions.type, "like")));
      const dislikes = await db.select().from(forumReactions).where(and(eq(forumReactions.commentId, c.id), eq(forumReactions.type, "dislike")));
      let userReaction = null;
      if (userId) {
        const [r] = await db.select().from(forumReactions).where(and(eq(forumReactions.commentId, c.id), eq(forumReactions.userId, userId)));
        userReaction = r?.type || null;
      }
      result.push({
        ...c,
        author: author?.displayName || author?.username || "Unknown",
        authorProfilePicture: author?.profilePicture || null,
        likes: likes.length,
        dislikes: dislikes.length,
        userReaction,
      });
    }
    return result;
  },

  async createComment(data: { content: string; threadId: number; authorId: number; attachments?: string[] }) {
    const [comment] = await db.insert(forumComments).values(data).returning();
    return comment;
  },

  async updateComment(id: number, data: { content: string }) {
    const [comment] = await db.update(forumComments).set(data).where(eq(forumComments.id, id)).returning();
    return comment;
  },

  async deleteComment(id: number) {
    await db.delete(forumComments).where(eq(forumComments.id, id));
  },

  async toggleReaction(userId: number, type: string, threadId?: number, commentId?: number) {
    const conditions = [eq(forumReactions.userId, userId)];
    if (threadId) conditions.push(eq(forumReactions.threadId, threadId));
    if (commentId) conditions.push(eq(forumReactions.commentId, commentId));

    const [existing] = await db.select().from(forumReactions).where(and(...conditions));
    if (existing) {
      if (existing.type === type) {
        await db.delete(forumReactions).where(eq(forumReactions.id, existing.id));
      } else {
        await db.update(forumReactions).set({ type }).where(eq(forumReactions.id, existing.id));
      }
    } else {
      await db.insert(forumReactions).values({ userId, type, threadId: threadId || null, commentId: commentId || null });
    }
  },

  async getPollForThread(threadId: number, userId?: number) {
    const options = await db.select().from(forumPollOptions)
      .where(eq(forumPollOptions.threadId, threadId))
      .orderBy(forumPollOptions.sortOrder);
    if (options.length === 0) return null;

    const allVotes = await db.select().from(forumPollVotes)
      .where(eq(forumPollVotes.threadId, threadId));
    const totalVotes = allVotes.length;

    let userVoteOptionId: number | null = null;
    if (userId) {
      const [userVote] = await db.select().from(forumPollVotes)
        .where(and(eq(forumPollVotes.threadId, threadId), eq(forumPollVotes.userId, userId)));
      userVoteOptionId = userVote?.optionId || null;
    }

    const optionsWithVotes = options.map(o => ({
      ...o,
      votes: allVotes.filter(v => v.optionId === o.id).length,
    }));

    return { options: optionsWithVotes, totalVotes, userVoteOptionId };
  },

  async createPollOptions(threadId: number, options: string[]) {
    for (let i = 0; i < options.length; i++) {
      await db.insert(forumPollOptions).values({ threadId, text: options[i], sortOrder: i });
    }
  },

  async votePoll(threadId: number, optionId: number, userId: number) {
    const [option] = await db.select().from(forumPollOptions)
      .where(and(eq(forumPollOptions.id, optionId), eq(forumPollOptions.threadId, threadId)));
    if (!option) throw new Error("Invalid poll option");

    const [thread] = await db.select().from(forumThreads).where(eq(forumThreads.id, threadId));
    if (thread?.isLocked) throw new Error("Thread is locked");

    const [existing] = await db.select().from(forumPollVotes)
      .where(and(eq(forumPollVotes.threadId, threadId), eq(forumPollVotes.userId, userId)));
    if (existing) {
      if (existing.optionId === optionId) {
        await db.delete(forumPollVotes).where(eq(forumPollVotes.id, existing.id));
        return { action: "removed" };
      }
      await db.update(forumPollVotes).set({ optionId }).where(eq(forumPollVotes.id, existing.id));
      return { action: "changed" };
    }
    await db.insert(forumPollVotes).values({ optionId, userId, threadId });
    return { action: "voted" };
  },

  async getRecentThreads() {
    const threads = await db.select().from(forumThreads).orderBy(desc(forumThreads.createdAt)).limit(5);
    const result = [];
    for (const t of threads) {
      const author = await this.getUser(t.authorId);
      const comments = await db.select().from(forumComments).where(eq(forumComments.threadId, t.id));
      result.push({
        ...t,
        author: author?.displayName || author?.username || "Unknown",
        commentCount: comments.length,
      });
    }
    return result;
  },

  async getAnnouncements() {
    const rows = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        content: announcements.content,
        imageUrl: announcements.imageUrl,
        imageCaption: announcements.imageCaption,
        type: announcements.type,
        authorId: announcements.authorId,
        createdAt: announcements.createdAt,
        authorName: users.displayName,
        authorUsername: users.username,
      })
      .from(announcements)
      .leftJoin(users, eq(announcements.authorId, users.id))
      .orderBy(desc(announcements.createdAt));

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      content: row.content,
      imageUrl: row.imageUrl,
      imageCaption: row.imageCaption,
      type: row.type,
      authorId: row.authorId,
      createdAt: row.createdAt,
      authorDisplay: (row.type === "event_result" || row.type === "event_notification")
        ? "UDisc"
        : row.authorName || row.authorUsername || null,
    }));
  },

  async createAnnouncement(data: { title: string; content: string; imageUrl?: string | null; imageCaption?: string | null; type?: string; authorId?: number }) {
    const [a] = await db.insert(announcements).values(data).returning();
    return a;
  },

  async deleteAnnouncement(id: number) {
    await db.delete(announcements).where(eq(announcements.id, id));
  },

  async getClubInfo() {
    const [info] = await db.select().from(clubInfo).limit(1);
    return info;
  },

  async upsertClubInfo(summary: string) {
    const existing = await this.getClubInfo();
    if (existing) {
      await db.update(clubInfo).set({ summary, updatedAt: new Date() }).where(eq(clubInfo.id, existing.id));
    } else {
      await db.insert(clubInfo).values({ summary });
    }
  },

  async updateClubBylaws(bylawsUrl: string | null) {
    const existing = await this.getClubInfo();
    if (existing) {
      await db.update(clubInfo).set({ bylawsUrl, updatedAt: new Date() }).where(eq(clubInfo.id, existing.id));
    } else {
      await db.insert(clubInfo).values({ summary: "", bylawsUrl });
    }
  },

  async getOfficers() {
    return db.select().from(clubOfficers).orderBy(clubOfficers.sortOrder);
  },

  async createOfficer(data: { name: string; position: string; imageUrl?: string | null; bio?: string | null; sortOrder?: number; userId?: number | null }) {
    const [o] = await db.insert(clubOfficers).values(data).returning();
    return o;
  },

  async updateOfficer(id: number, data: { name?: string; position?: string; imageUrl?: string | null; bio?: string | null; sortOrder?: number; userId?: number | null }) {
    const [o] = await db.update(clubOfficers).set(data).where(eq(clubOfficers.id, id)).returning();
    return o;
  },

  async updateOfficerOrders(orders: { id: number; sortOrder: number }[]) {
    for (const { id, sortOrder } of orders) {
      await db.update(clubOfficers).set({ sortOrder }).where(eq(clubOfficers.id, id));
    }
  },

  async deleteOfficer(id: number) {
    await db.delete(clubOfficers).where(eq(clubOfficers.id, id));
  },

  async getSponsors() {
    return db.select().from(clubSponsors).orderBy(clubSponsors.sortOrder);
  },

  async createSponsor(data: { name: string; logoUrl?: string | null; websiteUrl?: string | null; description?: string | null }) {
    const [s] = await db.insert(clubSponsors).values(data).returning();
    return s;
  },

  async deleteSponsor(id: number) {
    await db.delete(clubSponsors).where(eq(clubSponsors.id, id));
  },

  async getHistoryYears() {
    const rows = await db.selectDistinct({ year: historyEvents.year }).from(historyEvents).orderBy(desc(historyEvents.year));
    return rows.map(r => r.year);
  },

  async getHistoryEvents(year: number) {
    return db.select().from(historyEvents).where(eq(historyEvents.year, year)).orderBy(historyEvents.createdAt);
  },

  async createHistoryEvent(data: { year: number; title: string; description: string; imageUrl?: string | null; imageCaption?: string | null }) {
    const [e] = await db.insert(historyEvents).values(data).returning();
    return e;
  },

  async updateHistoryEvent(id: number, data: { year?: number; title?: string; description?: string; imageUrl?: string | null; imageCaption?: string | null }) {
    const [e] = await db.update(historyEvents).set(data).where(eq(historyEvents.id, id)).returning();
    return e;
  },

  async deleteHistoryEvent(id: number) {
    await db.delete(historyEvents).where(eq(historyEvents.id, id));
  },

  async getLeagues() {
    return db.select().from(leagues).orderBy(desc(leagues.isActive), leagues.name);
  },

  async getLeague(id: number) {
    const [l] = await db.select().from(leagues).where(eq(leagues.id, id));
    return l;
  },

  async createLeague(data: { name: string; udiscUrl?: string | null }) {
    const [l] = await db.insert(leagues).values(data).returning();
    return l;
  },

  async deleteLeague(id: number) {
    await db.delete(leagues).where(eq(leagues.id, id));
  },

  async clearLeagueData(id: number) {
    await db.delete(leagueEvents).where(eq(leagueEvents.leagueId, id));
    await db.delete(leaguePlayers).where(eq(leaguePlayers.leagueId, id));
    await db.delete(leagueStandings).where(eq(leagueStandings.leagueId, id));
  },

  async getUpcomingEvents(limit = 5) {
    const events = await db.select({
      id: leagueEvents.id,
      name: leagueEvents.name,
      date: leagueEvents.date,
      courseName: leagueEvents.courseName,
      leagueId: leagueEvents.leagueId,
      leagueName: leagues.name,
      udiscEventPath: leagueEvents.udiscEventPath,
    })
    .from(leagueEvents)
    .innerJoin(leagues, eq(leagueEvents.leagueId, leagues.id))
    .where(and(
      eq(leagueEvents.isFinished, false),
      sql`${leagueEvents.date} >= NOW()`
    ))
    .orderBy(leagueEvents.date)
    .limit(limit);
    return events;
  },

  async getLeagueEvents(leagueId: number) {
    const events = await db.select().from(leagueEvents).where(eq(leagueEvents.leagueId, leagueId)).orderBy(leagueEvents.date);
    const result = [];
    for (const e of events) {
      const results = await db.select().from(leagueResults).where(eq(leagueResults.eventId, e.id));
      result.push({ ...e, resultCount: results.length });
    }
    return result;
  },

  async getEvent(id: number) {
    const [e] = await db.select().from(leagueEvents).where(eq(leagueEvents.id, id));
    return e;
  },

  async getEventResults(eventId: number) {
    const results = await db.select().from(leagueResults)
      .where(eq(leagueResults.eventId, eventId))
      .orderBy(leagueResults.division, leagueResults.position);
    const enriched = [];
    for (const r of results) {
      const [player] = await db.select().from(leaguePlayers).where(eq(leaguePlayers.id, r.playerId));
      let linkedUsername: string | null = null;
      if (player?.userId) {
        const [u] = await db.select().from(users).where(eq(users.id, player.userId));
        linkedUsername = u?.username || null;
      }
      enriched.push({ ...r, playerName: player?.name || "Unknown", udiscName: player?.udiscName || null, linkedUserId: player?.userId || null, linkedUsername });
    }
    return enriched;
  },

  async getLeaguePlayers(leagueId: number) {
    return db.select().from(leaguePlayers).where(eq(leaguePlayers.leagueId, leagueId)).orderBy(leaguePlayers.name);
  },

  async getPlayer(id: number) {
    const [p] = await db.select().from(leaguePlayers).where(eq(leaguePlayers.id, id));
    return p;
  },

  async getPlayerResults(playerId: number) {
    const results = await db.select().from(leagueResults).where(eq(leagueResults.playerId, playerId));
    const enriched = [];
    for (const r of results) {
      const event = await this.getEvent(r.eventId);
      enriched.push({
        ...r,
        eventName: event?.name || "Unknown",
        eventDate: event?.date?.toISOString() || null,
      });
    }
    return enriched;
  },

  async getUserLeagueStats(userId: number) {
    const players = await db.select().from(leaguePlayers).where(eq(leaguePlayers.userId, userId));
    const allResults = [];
    const allStandings = [];
    for (const player of players) {
      const results = await db.select().from(leagueResults).where(eq(leagueResults.playerId, player.id));
      for (const r of results) {
        const event = await this.getEvent(r.eventId);
        const league = event?.leagueId != null ? await this.getLeague(event.leagueId) : null;
        allResults.push({
          ...r,
          eventName: event?.name || "Unknown",
          eventDate: event?.date?.toISOString() || null,
          leagueName: league?.name || null,
          division: r.division,
        });
      }
      const standings = await db.select().from(leagueStandings)
        .where(and(eq(leagueStandings.leagueId, player.leagueId), eq(leagueStandings.playerName, player.name)));
      for (const s of standings) {
        const league = await this.getLeague(player.leagueId);
        allStandings.push({ ...s, leagueName: league?.name || null });
      }
    }
    allResults.sort((a, b) => (b.eventDate || "").localeCompare(a.eventDate || ""));
    return { results: allResults, standings: allStandings };
  },

  async getScrapeLog() {
    return db.select().from(scrapeLog).orderBy(desc(scrapeLog.startedAt)).limit(20);
  },

  async upsertLeagueEvent(leagueId: number, data: { name: string; date: Date | null; courseName: string | null; isFinished: boolean; isTeamEvent?: boolean; udiscShortId: string; udiscEventPath?: string | null }) {
    const existing = await db.select().from(leagueEvents)
      .where(and(eq(leagueEvents.leagueId, leagueId), eq(leagueEvents.udiscShortId, data.udiscShortId)));
    if (existing.length > 0) {
      const [updated] = await db.update(leagueEvents)
        .set({ name: data.name, date: data.date, courseName: data.courseName, isFinished: data.isFinished, isTeamEvent: data.isTeamEvent ?? false, udiscEventPath: data.udiscEventPath || null })
        .where(eq(leagueEvents.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(leagueEvents)
      .values({ leagueId, name: data.name, date: data.date, courseName: data.courseName, isFinished: data.isFinished, isTeamEvent: data.isTeamEvent ?? false, udiscShortId: data.udiscShortId, udiscEventPath: data.udiscEventPath || null })
      .returning();
    return created;
  },

  async getEventResultCount(eventId: number): Promise<number> {
    const results = await db.select().from(leagueResults).where(eq(leagueResults.eventId, eventId));
    return results.length;
  },

  async markPastEventsAsFinished(): Promise<number> {
    const now = new Date();
    const allEvents = await db.select().from(leagueEvents).where(eq(leagueEvents.isFinished, false));
    let updated = 0;
    for (const event of allEvents) {
      if (event.date && event.date <= now) {
        await db.update(leagueEvents).set({ isFinished: true }).where(eq(leagueEvents.id, event.id));
        updated++;
      }
    }
    return updated;
  },

  async getLeagueLeaderboard(leagueId: number) {
    const allFinishedEvents = await db.select().from(leagueEvents)
      .where(and(eq(leagueEvents.leagueId, leagueId), eq(leagueEvents.isFinished, true)))
      .orderBy(leagueEvents.date);

    // Only singles events count toward individual season standings
    const events = allFinishedEvents.filter((e) => !e.isTeamEvent);

    type PlayerEntry = {
      id: number;
      name: string;
      division: string;
      eventsPlayed: number;
      totalScore: number | null;
      avgPosition: number;
      bestPosition: number;
      wins: number;
      points: number;
      isDnf: boolean;
      eventResults: { eventId: number; position: number; score: number | null; par: number | null; isDnf: boolean }[];
    };

    const divisionMap = new Map<string, Map<number, PlayerEntry>>();

    for (const event of events) {
      const results = await db.select().from(leagueResults)
        .where(eq(leagueResults.eventId, event.id))
        .orderBy(leagueResults.position);

      const divGroups = new Map<string, typeof results>();
      for (const r of results) {
        const div = r.division || "Division 1";
        if (!divGroups.has(div)) divGroups.set(div, []);
        divGroups.get(div)!.push(r);
      }

      for (const [div, divResults] of divGroups) {
        if (!divisionMap.has(div)) divisionMap.set(div, new Map());
        const playerMap = divisionMap.get(div)!;
        const totalInDiv = divResults.length;

        for (const result of divResults) {
          if (!playerMap.has(result.playerId)) {
            const [player] = await db.select().from(leaguePlayers).where(eq(leaguePlayers.id, result.playerId));
            playerMap.set(result.playerId, {
              id: result.playerId,
              name: player?.name || "Unknown",
              division: div,
              eventsPlayed: 0,
              totalScore: null,
              avgPosition: 0,
              bestPosition: 999,
              wins: 0,
              points: 0,
              isDnf: false,
              eventResults: [],
            });
          }

          const entry = playerMap.get(result.playerId)!;
          entry.eventsPlayed++;
          const isDnf = result.isDnf ?? false;

          if (result.score != null && !isDnf) {
            entry.totalScore = (entry.totalScore ?? 0) + result.score;
          }

          const pos = result.position || 1;
          entry.avgPosition = ((entry.avgPosition * (entry.eventsPlayed - 1)) + pos) / entry.eventsPlayed;
          if (pos < entry.bestPosition) entry.bestPosition = pos;
          if (pos === 1 && !isDnf) entry.wins++;

          const pointsForPlace = isDnf ? 0 : Math.max(1, totalInDiv - pos + 1);
          entry.points += pointsForPlace;

          entry.eventResults.push({
            eventId: event.id,
            position: pos,
            score: result.score ?? null,
            par: result.par ?? null,
            isDnf,
          });
        }
      }
    }

    const divisions = Array.from(divisionMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([divisionName, playerMap]) => {
        const standings = Array.from(playerMap.values())
          .sort((a, b) => b.points - a.points || a.avgPosition - b.avgPosition)
          .map((s, i) => ({
            rank: i + 1,
            playerId: s.id,
            playerName: s.name,
            division: divisionName,
            eventsPlayed: s.eventsPlayed,
            points: s.points,
            wins: s.wins,
            bestPosition: s.bestPosition === 999 ? null : s.bestPosition,
            avgPosition: Math.round(s.avgPosition * 10) / 10,
            totalScore: s.totalScore,
            isDnf: s.isDnf,
            eventResults: s.eventResults,
          }));
        return { divisionName, standings };
      });

    return {
      events: events.map((e) => ({ id: e.id, name: e.name, date: e.date?.toISOString() || null, courseName: e.courseName })),
      divisions,
    };
  },

  async updateLeagueEvent(id: number, data: { isFinished?: boolean }) {
    const [updated] = await db.update(leagueEvents).set(data).where(eq(leagueEvents.id, id)).returning();
    return updated;
  },

  async upsertLeaguePlayer(leagueId: number, data: { name: string; udiscName: string }) {
    const existing = await db.select().from(leaguePlayers)
      .where(and(eq(leaguePlayers.leagueId, leagueId), eq(leaguePlayers.name, data.name)));
    if (existing.length > 0) {
      const player = existing[0];
      const incomingIsReal = data.udiscName && data.udiscName !== data.name;
      if (incomingIsReal && player.udiscName !== data.udiscName) {
        const [updated] = await db.update(leaguePlayers)
          .set({ udiscName: data.udiscName })
          .where(eq(leaguePlayers.id, player.id))
          .returning();
        return updated;
      }
      return player;
    }
    const [created] = await db.insert(leaguePlayers)
      .values({ leagueId, name: data.name, udiscName: data.udiscName })
      .returning();
    return created;
  },

  async upsertLeagueResult(eventId: number, playerId: number, data: { score: number | null; position: number; par: number | null; division?: string | null; isDnf?: boolean }) {
    const existing = await db.select().from(leagueResults)
      .where(and(eq(leagueResults.eventId, eventId), eq(leagueResults.playerId, playerId)));
    if (existing.length > 0) {
      const [updated] = await db.update(leagueResults)
        .set(data).where(eq(leagueResults.id, existing[0].id)).returning();
      return updated;
    }
    const [created] = await db.insert(leagueResults)
      .values({ eventId, playerId, ...data }).returning();
    return created;
  },

  async updateScrapeLog(id: number, data: { status?: string; completedAt?: Date | null; duration?: number; eventsScraped?: number; playersScraped?: number; errorMessage?: string | null }) {
    const [updated] = await db.update(scrapeLog).set(data).where(eq(scrapeLog.id, id)).returning();
    return updated;
  },

  async createScrapeLog(leagueId?: number) {
    const [log] = await db.insert(scrapeLog).values({
      leagueId,
      status: "running",
      eventsScraped: 0,
      playersScraped: 0,
    }).returning();
    return log;
  },

  async getHitCount(increment: boolean = false) {
    const [counter] = await db.select().from(hitCounter).limit(1);
    if (!counter) {
      const initialCount = increment ? 1 : 0;
      const [newCounter] = await db.insert(hitCounter).values({ count: initialCount }).returning();
      return newCounter.count || 0;
    }
    if (increment) {
      const newCount = (counter.count || 0) + 1;
      await db.update(hitCounter).set({ count: newCount }).where(eq(hitCounter.id, counter.id));
      return newCount;
    }
    return counter.count || 0;
  },

  async search(query: string) {
    const results: { type: string; id: number; title: string; snippet: string }[] = [];
    const pattern = `%${query}%`;

    const threads = await db.select().from(forumThreads).where(
      or(ilike(forumThreads.title, pattern), ilike(forumThreads.content, pattern))
    ).limit(10);
    for (const t of threads) {
      results.push({ type: "thread", id: t.id, title: t.title, snippet: t.content.substring(0, 150) });
    }

    const anns = await db.select().from(announcements).where(
      or(ilike(announcements.title, pattern), ilike(announcements.content, pattern))
    ).limit(10);
    for (const a of anns) {
      results.push({ type: "announcement", id: a.id, title: a.title, snippet: a.content.substring(0, 150) });
    }

    const history = await db.select().from(historyEvents).where(
      or(ilike(historyEvents.title, pattern), ilike(historyEvents.description, pattern))
    ).limit(10);
    for (const h of history) {
      results.push({ type: "history", id: h.id, title: h.title, snippet: h.description.substring(0, 150) });
    }

    return results;
  },

  async getAllLeagueEvents() {
    return db.select({
      id: leagueEvents.id,
      name: leagueEvents.name,
      date: leagueEvents.date,
      leagueId: leagueEvents.leagueId,
      courseName: leagueEvents.courseName,
      isFinished: leagueEvents.isFinished,
      udiscEventPath: leagueEvents.udiscEventPath,
      leagueName: leagues.name,
    }).from(leagueEvents)
      .leftJoin(leagues, eq(leagueEvents.leagueId, leagues.id))
      .orderBy(leagueEvents.date);
  },

  async getTransactions() {
    return db.select().from(transactions).orderBy(desc(transactions.createdAt));
  },

  async createTransaction(data: { type: string; category: string; description: string; amount: number; leagueEventId?: number | null; createdBy?: number | null }) {
    const [t] = await db.insert(transactions).values(data).returning();
    return t;
  },

  async getTransactionById(id: number) {
    const [t] = await db.select().from(transactions).where(eq(transactions.id, id));
    return t ?? null;
  },

  async deleteTransaction(id: number) {
    await db.delete(transactions).where(eq(transactions.id, id));
  },

  async getTransactionCategories() {
    return db.select().from(transactionCategories).orderBy(transactionCategories.name);
  },

  async createTransactionCategory(name: string) {
    const [cat] = await db.insert(transactionCategories).values({ name }).returning();
    return cat;
  },

  async updateTransactionCategory(id: number, name: string) {
    const existing = await db.select().from(transactionCategories).where(eq(transactionCategories.id, id));
    if (!existing.length) throw new Error("Category not found");
    const oldName = existing[0].name;
    const [cat] = await db.update(transactionCategories).set({ name }).where(eq(transactionCategories.id, id)).returning();
    await db.update(transactions).set({ category: name }).where(eq(transactions.category, oldName));
    return cat;
  },

  async countTransactionsForCategory(name: string) {
    const rows = await db.select({ count: sql<number>`count(*)::int` }).from(transactions).where(eq(transactions.category, name));
    return rows[0]?.count ?? 0;
  },

  async transferAndDeleteTransactionCategory(id: number, transferToName: string) {
    const existing = await db.select().from(transactionCategories).where(eq(transactionCategories.id, id));
    if (!existing.length) throw new Error("Category not found");
    const oldName = existing[0].name;
    await db.update(transactions).set({ category: transferToName }).where(eq(transactions.category, oldName));
    await db.delete(transactionCategories).where(eq(transactionCategories.id, id));
  },

  async deleteTransactionCategory(id: number) {
    await db.delete(transactionCategories).where(eq(transactionCategories.id, id));
  },

  async getLeagueStandings(leagueId: number) {
    const rows = await db.select().from(leagueStandings)
      .where(eq(leagueStandings.leagueId, leagueId))
      .orderBy(leagueStandings.division, leagueStandings.rank);
    const enrichedRows = [];
    for (const r of rows) {
      let linkedUserId: number | null = null;
      let linkedUsername: string | null = null;
      if (r.udiscName) {
        const [player] = await db.select().from(leaguePlayers)
          .where(and(eq(leaguePlayers.leagueId, leagueId), eq(leaguePlayers.udiscName, r.udiscName)));
        if (player?.userId) {
          const [u] = await db.select().from(users).where(eq(users.id, player.userId));
          linkedUserId = player.userId;
          linkedUsername = u?.username || null;
        }
      }
      enrichedRows.push({ ...r, linkedUserId, linkedUsername });
    }
    const divMap = new Map<string, typeof enrichedRows>();
    for (const r of enrichedRows) {
      if (!divMap.has(r.division)) divMap.set(r.division, []);
      divMap.get(r.division)!.push(r);
    }
    return Array.from(divMap.entries()).map(([division, standings]) => ({ division, standings }));
  },

  async saveLeagueStandings(leagueId: number, entries: { division: string; rank: number; playerName: string; udiscName: string | null; totalPoints: number | null }[]) {
    await db.delete(leagueStandings).where(eq(leagueStandings.leagueId, leagueId));
    if (entries.length > 0) {
      await db.insert(leagueStandings).values(entries.map((e) => ({ ...e, leagueId })));
    }
    for (const entry of entries) {
      if (!entry.udiscName) continue;
      const existing = await db.select().from(leaguePlayers)
        .where(and(eq(leaguePlayers.leagueId, leagueId), eq(leaguePlayers.name, entry.playerName)));
      if (existing.length > 0) {
        const matchedUser = await this.getUserByUdiscUsername(entry.udiscName);
        await db.update(leaguePlayers)
          .set({ udiscName: entry.udiscName, userId: matchedUser?.id ?? existing[0].userId ?? null })
          .where(eq(leaguePlayers.id, existing[0].id));
      }
    }
    return entries.length;
  },

  // Kanban
  async getKanbanBuckets() {
    return db.select().from(kanbanBuckets).orderBy(kanbanBuckets.sortOrder);
  },

  async createKanbanBucket(data: { name: string; color?: string; sortOrder?: number }) {
    const [bucket] = await db.insert(kanbanBuckets).values(data).returning();
    return bucket;
  },

  async updateKanbanBucket(id: number, data: Partial<{ name: string; color: string; sortOrder: number }>) {
    const [bucket] = await db.update(kanbanBuckets).set(data).where(eq(kanbanBuckets.id, id)).returning();
    return bucket;
  },

  async deleteKanbanBucket(id: number) {
    await db.delete(kanbanBuckets).where(eq(kanbanBuckets.id, id));
  },

  async getKanbanBoard() {
    const buckets = await db.select().from(kanbanBuckets).orderBy(kanbanBuckets.sortOrder);
    const result = [];
    for (const bucket of buckets) {
      const items = await db.select().from(kanbanItems)
        .where(eq(kanbanItems.bucketId, bucket.id))
        .orderBy(kanbanItems.sortOrder);
      const itemsWithDetails = [];
      for (const item of items) {
        const assigneeRows = await db.select().from(kanbanItemAssignees)
          .where(eq(kanbanItemAssignees.itemId, item.id));
        const assignees = [];
        for (const a of assigneeRows) {
          const [user] = await db.select({
            id: users.id,
            username: users.username,
            displayName: users.displayName,
          }).from(users).where(eq(users.id, a.userId));
          if (user) assignees.push({ ...a, user });
        }
        const subtasks = await db.select().from(kanbanSubtasks)
          .where(eq(kanbanSubtasks.itemId, item.id))
          .orderBy(kanbanSubtasks.sortOrder);
        const labelRows = await db.select().from(kanbanItemLabels)
          .where(eq(kanbanItemLabels.itemId, item.id));
        const labels = [];
        for (const lr of labelRows) {
          const [label] = await db.select().from(kanbanLabels).where(eq(kanbanLabels.id, lr.labelId));
          if (label) labels.push({ ...lr, label });
        }
        const attachments = await db.select().from(kanbanAttachments)
          .where(eq(kanbanAttachments.itemId, item.id))
          .orderBy(kanbanAttachments.createdAt);
        itemsWithDetails.push({ ...item, assignees, subtasks, labels, attachments });
      }
      result.push({ ...bucket, items: itemsWithDetails });
    }
    return result;
  },

  async getKanbanLabels() {
    return db.select().from(kanbanLabels).orderBy(kanbanLabels.name);
  },

  async createKanbanLabel(data: { name: string; color?: string }) {
    const [label] = await db.insert(kanbanLabels).values(data).returning();
    return label;
  },

  async updateKanbanLabel(id: number, data: Partial<{ name: string; color: string }>) {
    const [label] = await db.update(kanbanLabels).set(data).where(eq(kanbanLabels.id, id)).returning();
    return label;
  },

  async deleteKanbanLabel(id: number) {
    await db.delete(kanbanLabels).where(eq(kanbanLabels.id, id));
  },

  async addKanbanItemLabel(itemId: number, labelId: number) {
    const existing = await db.select().from(kanbanItemLabels)
      .where(and(eq(kanbanItemLabels.itemId, itemId), eq(kanbanItemLabels.labelId, labelId)));
    if (existing.length > 0) return existing[0];
    const [row] = await db.insert(kanbanItemLabels).values({ itemId, labelId }).returning();
    return row;
  },

  async removeKanbanItemLabel(itemId: number, labelId: number) {
    await db.delete(kanbanItemLabels)
      .where(and(eq(kanbanItemLabels.itemId, itemId), eq(kanbanItemLabels.labelId, labelId)));
  },

  async createKanbanAttachment(data: { itemId: number; fileUrl: string; fileName: string }) {
    const [attachment] = await db.insert(kanbanAttachments).values(data).returning();
    return attachment;
  },

  async deleteKanbanAttachment(id: number) {
    await db.delete(kanbanAttachments).where(eq(kanbanAttachments.id, id));
  },

  async createKanbanItem(data: { bucketId: number; title: string; description?: string; dueDate?: Date | null; sortOrder?: number }) {
    const [item] = await db.insert(kanbanItems).values(data).returning();
    return item;
  },

  async updateKanbanItem(id: number, data: Partial<{ bucketId: number; title: string; description: string | null; dueDate: Date | null; sortOrder: number }>) {
    const [item] = await db.update(kanbanItems).set(data).where(eq(kanbanItems.id, id)).returning();
    return item;
  },

  async deleteKanbanItem(id: number) {
    await db.delete(kanbanItems).where(eq(kanbanItems.id, id));
  },

  async addKanbanAssignee(itemId: number, userId: number) {
    const existing = await db.select().from(kanbanItemAssignees)
      .where(and(eq(kanbanItemAssignees.itemId, itemId), eq(kanbanItemAssignees.userId, userId)));
    if (existing.length > 0) return existing[0];
    const [row] = await db.insert(kanbanItemAssignees).values({ itemId, userId }).returning();
    return row;
  },

  async removeKanbanAssignee(itemId: number, userId: number) {
    await db.delete(kanbanItemAssignees)
      .where(and(eq(kanbanItemAssignees.itemId, itemId), eq(kanbanItemAssignees.userId, userId)));
  },

  async createKanbanSubtask(data: { itemId: number; title: string; sortOrder?: number }) {
    const [subtask] = await db.insert(kanbanSubtasks).values(data).returning();
    return subtask;
  },

  async updateKanbanSubtask(id: number, data: Partial<{ title: string; isCompleted: boolean; sortOrder: number }>) {
    const [subtask] = await db.update(kanbanSubtasks).set(data).where(eq(kanbanSubtasks.id, id)).returning();
    return subtask;
  },

  async deleteKanbanSubtask(id: number) {
    await db.delete(kanbanSubtasks).where(eq(kanbanSubtasks.id, id));
  },

  async createMembershipApplication(data: InsertMembershipApplication & { userId?: number | null }) {
    const [app] = await db.insert(membershipApplications).values(data).returning();
    return app;
  },

  async getMembershipApplications() {
    return db.select().from(membershipApplications).orderBy(desc(membershipApplications.createdAt));
  },

  async getUserMembershipForYear(userId: number, year: number) {
    const start = new Date(year, 0, 1);
    const end = new Date(year + 1, 0, 1);
    const [app] = await db.select().from(membershipApplications)
      .where(
        and(
          eq(membershipApplications.userId, userId),
          gte(membershipApplications.createdAt, start),
          lt(membershipApplications.createdAt, end)
        )
      ).limit(1);
    return app ?? null;
  },

  async updateMembershipApplicationStatus(id: number, status: string) {
    const [app] = await db.update(membershipApplications).set({ status }).where(eq(membershipApplications.id, id)).returning();
    return app;
  },

  async updateMembershipDuesPaid(id: number, duesPaid: boolean) {
    const [app] = await db.update(membershipApplications).set({ duesPaid }).where(eq(membershipApplications.id, id)).returning();
    return app;
  },

  async searchUserByUsername(username: string) {
    const [user] = await db.select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
    }).from(users).where(eq(users.username, username));
    return user || null;
  },

  async userHasMembership(userId: number) {
    const currentYear = new Date().getFullYear();
    const apps = await db.select().from(membershipApplications);
    return apps.some((app) => {
      const appYear = app.createdAt ? new Date(app.createdAt).getFullYear() : 0;
      return appYear === currentYear && Array.isArray(app.familyMemberIds) && app.familyMemberIds.includes(userId);
    });
  },

  async updateClubMembershipShirt(membershipShirtUrl: string | null) {
    const existing = await this.getClubInfo();
    if (existing) {
      await db.update(clubInfo).set({ membershipShirtUrl, updatedAt: new Date() }).where(eq(clubInfo.id, existing.id));
    } else {
      await db.insert(clubInfo).values({ summary: "", membershipShirtUrl });
    }
  },

  async hasPdgaPlayerEvent(userId: number, eventId: string): Promise<boolean> {
    const rows = await db.select({ id: pdgaPlayerEvents.id })
      .from(pdgaPlayerEvents)
      .where(and(
        eq(pdgaPlayerEvents.userId, userId),
        eq(pdgaPlayerEvents.eventId, eventId),
      ))
      .limit(1);
    return rows.length > 0;
  },

  async savePdgaPlayerEvent(data: {
    userId: number;
    pdgaNumber: string;
    eventId: string;
    eventName: string;
    division: string | null;
    divisionName: string | null;
    place: number | null;
    points: string | null;
    tier: string | null;
    startDate: string | null;
    endDate: string | null;
    location: string | null;
    playerRating: number | null;
    par: number | null;
    totalScore: number | null;
    rounds: string | null;
    year: number | null;
  }): Promise<PdgaPlayerEvent> {
    // Upsert: remove any existing records for this user+event, then insert fresh
    await db.delete(pdgaPlayerEvents).where(and(
      eq(pdgaPlayerEvents.userId, data.userId),
      eq(pdgaPlayerEvents.eventId, data.eventId),
    ));
    const [row] = await db.insert(pdgaPlayerEvents).values(data).returning();
    return row;
  },

  async getPdgaPlayerEvents(userId: number): Promise<PdgaPlayerEvent[]> {
    return db.select()
      .from(pdgaPlayerEvents)
      .where(eq(pdgaPlayerEvents.userId, userId))
      .orderBy(desc(pdgaPlayerEvents.year), desc(pdgaPlayerEvents.startDate));
  },

  async deletePdgaPlayerEvents(userId: number): Promise<void> {
    await db.delete(pdgaPlayerEvents).where(eq(pdgaPlayerEvents.userId, userId));
  },

  async getShirtInventory(): Promise<ShirtInventoryItem[]> {
    return db.select().from(shirtInventory).orderBy(shirtInventory.size, shirtInventory.material);
  },

  async getAvailableShirtOptions(): Promise<ShirtInventoryItem[]> {
    const { gt } = await import("drizzle-orm");
    return db.select().from(shirtInventory)
      .where(gt(shirtInventory.quantity, 0))
      .orderBy(shirtInventory.size, shirtInventory.material);
  },

  async getShirtInventoryVariant(material: string, size: string): Promise<ShirtInventoryItem | null> {
    const [item] = await db.select().from(shirtInventory)
      .where(and(eq(shirtInventory.material, material), eq(shirtInventory.size, size)))
      .limit(1);
    return item || null;
  },

  async getShirtInventoryTotalQuantity(): Promise<number> {
    const [row] = await db
      .select({ total: sql<number>`coalesce(sum(${shirtInventory.quantity}), 0)::int` })
      .from(shirtInventory);
    return row?.total ?? 0;
  },

  async decrementShirtInventory(material: string, size: string): Promise<ShirtInventoryItem | null> {
    const existing = await this.getShirtInventoryVariant(material, size);
    if (!existing) return null;
    const nextQuantity = Math.max(0, existing.quantity - 1);
    const [item] = await db.update(shirtInventory)
      .set({ quantity: nextQuantity })
      .where(eq(shirtInventory.id, existing.id))
      .returning();
    return item || null;
  },

  async addShirtInventoryItem(data: { size: string; material: string; quantity: number }): Promise<ShirtInventoryItem> {
    const existing = await db.select().from(shirtInventory)
      .where(and(eq(shirtInventory.size, data.size), eq(shirtInventory.material, data.material)))
      .limit(1);
    if (existing.length > 0) {
      const [item] = await db.update(shirtInventory)
        .set({ quantity: existing[0].quantity + data.quantity })
        .where(eq(shirtInventory.id, existing[0].id))
        .returning();
      return item;
    }
    const [item] = await db.insert(shirtInventory).values(data).returning();
    return item;
  },

  async updateShirtInventoryItem(id: number, quantity: number): Promise<ShirtInventoryItem> {
    const [item] = await db.update(shirtInventory).set({ quantity }).where(eq(shirtInventory.id, id)).returning();
    return item;
  },

  async deleteShirtInventoryItem(id: number): Promise<void> {
    await db.delete(shirtInventory).where(eq(shirtInventory.id, id));
  },

  async getUsersWithEmailPreference(field: "emailNotifications" | "emailWeeklyUpdates" | "emailNewAnnouncements" | "emailNewForumThreads") {
    return db.select().from(users).where(
      and(
        eq(users[field], true),
        sql`${users.email} IS NOT NULL AND ${users.email} != ''`,
        eq(users.isBanned, false)
      )
    );
  },

  async getEventsIn24Hours() {
    const now = new Date();
    const in23h = new Date(now.getTime() + 23 * 60 * 60 * 1000);
    const in25h = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const events = await db.select({
      id: leagueEvents.id,
      name: leagueEvents.name,
      date: leagueEvents.date,
      courseName: leagueEvents.courseName,
      leagueId: leagueEvents.leagueId,
      leagueName: leagues.name,
    })
    .from(leagueEvents)
    .innerJoin(leagues, eq(leagueEvents.leagueId, leagues.id))
    .where(and(
      eq(leagueEvents.isFinished, false),
      sql`${leagueEvents.date} >= ${in23h.toISOString()}`,
      sql`${leagueEvents.date} <= ${in25h.toISOString()}`
    ));
    return events;
  },

  async getRecentAnnouncements(days = 7) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return db.select().from(announcements)
      .where(sql`${announcements.createdAt} >= ${since.toISOString()}`)
      .orderBy(desc(announcements.createdAt));
  },

  async getMarketplaceListings(): Promise<MarketplaceListingWithSeller[]> {
    const rows = await db
      .select({
        listing: marketplaceListings,
        sellerDisplayName: users.displayName,
        sellerUsername: users.username,
        sellerProfilePicture: users.profilePicture,
      })
      .from(marketplaceListings)
      .innerJoin(users, eq(marketplaceListings.sellerId, users.id))
      .orderBy(desc(marketplaceListings.createdAt));

    const pendingCounts = await db
      .select({
        listingId: marketplaceRequests.listingId,
        count: sql<number>`count(*)::int`,
      })
      .from(marketplaceRequests)
      .where(eq(marketplaceRequests.status, "pending"))
      .groupBy(marketplaceRequests.listingId);

    const countMap = new Map(pendingCounts.map((c) => [c.listingId, c.count]));

    return this.attachMarketplaceVariantOptions(rows.map((row) => ({
      ...row.listing,
      sellerName: row.sellerDisplayName || row.sellerUsername,
      sellerUsername: row.sellerUsername,
      sellerProfilePicture: row.sellerProfilePicture || null,
      pendingRequestCount: countMap.get(row.listing.id) ?? 0,
    })));
  },

  async attachMarketplaceVariantOptions(
    listings: MarketplaceListingWithSeller[]
  ): Promise<MarketplaceListingWithSeller[]> {
    const needsInventory = listings.some((listing) => listing.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE);
    if (!needsInventory) return listings;
    const variantOptions = await this.getShirtInventory();
    return listings.map((listing) =>
      listing.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE
        ? { ...listing, variantOptions }
        : listing
    );
  },

  async getMarketplaceListing(id: number): Promise<MarketplaceListingWithSeller | null> {
    const [row] = await db
      .select({
        listing: marketplaceListings,
        sellerDisplayName: users.displayName,
        sellerUsername: users.username,
        sellerProfilePicture: users.profilePicture,
      })
      .from(marketplaceListings)
      .innerJoin(users, eq(marketplaceListings.sellerId, users.id))
      .where(eq(marketplaceListings.id, id));

    if (!row) return null;

    const [pendingCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(marketplaceRequests)
      .where(and(eq(marketplaceRequests.listingId, id), eq(marketplaceRequests.status, "pending")));

    const [listing] = await this.attachMarketplaceVariantOptions([{
      ...row.listing,
      sellerName: row.sellerDisplayName || row.sellerUsername,
      sellerUsername: row.sellerUsername,
      sellerProfilePicture: row.sellerProfilePicture || null,
      pendingRequestCount: pendingCountRow?.count ?? 0,
    }]);
    return listing;
  },

  async getMarketplaceListingsBySeller(sellerId: number): Promise<MarketplaceListingWithSeller[]> {
    const rows = await db
      .select({
        listing: marketplaceListings,
        sellerDisplayName: users.displayName,
        sellerUsername: users.username,
        sellerProfilePicture: users.profilePicture,
      })
      .from(marketplaceListings)
      .innerJoin(users, eq(marketplaceListings.sellerId, users.id))
      .where(eq(marketplaceListings.sellerId, sellerId))
      .orderBy(desc(marketplaceListings.createdAt));

    const pendingCounts = await db
      .select({
        listingId: marketplaceRequests.listingId,
        count: sql<number>`count(*)::int`,
      })
      .from(marketplaceRequests)
      .where(eq(marketplaceRequests.status, "pending"))
      .groupBy(marketplaceRequests.listingId);

    const countMap = new Map(pendingCounts.map((c) => [c.listingId, c.count]));

    return this.attachMarketplaceVariantOptions(rows.map((row) => ({
      ...row.listing,
      sellerName: row.sellerDisplayName || row.sellerUsername,
      sellerUsername: row.sellerUsername,
      sellerProfilePicture: row.sellerProfilePicture || null,
      pendingRequestCount: countMap.get(row.listing.id) ?? 0,
    })));
  },

  async createMarketplaceListing(data: {
    sellerId: number;
    title: string;
    description: string;
    priceCents: number | null;
    category: string;
    condition: string | null;
    discBrand?: string | null;
    discMoldPlastic?: string | null;
    discWeightGrams?: number | null;
    apparelSize?: string | null;
    apparelMaterial?: string | null;
    inventorySource?: string | null;
    imageUrl?: string | null;
    allowPickup: boolean;
    pickupLocation?: string | null;
    allowShipping: boolean;
    shippingCostCents?: number | null;
    acceptsOffers: boolean;
    acceptsInPerson: boolean;
    acceptsVenmo: boolean;
    venmoHandle?: string | null;
    acceptsCashApp: boolean;
    cashAppTag?: string | null;
    acceptsPaypal: boolean;
    paypalHandle?: string | null;
    acceptsZelle: boolean;
    zelleInfo?: string | null;
  }): Promise<MarketplaceListing> {
    const [created] = await db.insert(marketplaceListings).values(data).returning();
    return created;
  },

  async updateMarketplaceListing(
    id: number,
    data: Partial<Omit<MarketplaceListing, "id" | "sellerId" | "createdAt">>
  ): Promise<MarketplaceListing | null> {
    const [updated] = await db
      .update(marketplaceListings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(marketplaceListings.id, id))
      .returning();
    return updated || null;
  },

  async deleteMarketplaceListing(id: number): Promise<void> {
    await db.delete(marketplaceListings).where(eq(marketplaceListings.id, id));
  },

  async createMarketplaceRequest(data: {
    listingId: number;
    buyerId: number;
    buyerName: string;
    buyerEmail: string;
    buyerPhone?: string | null;
    requestType: string;
    offerAmountCents: number;
    shippingCostCents: number;
    fulfillmentMethod: string;
    shippingName?: string | null;
    shippingAddress?: string | null;
    paymentMethod: string;
    message?: string | null;
    selectedSize?: string | null;
    selectedMaterial?: string | null;
    lastOfferBy?: string;
  }) {
    const [created] = await db.insert(marketplaceRequests).values(data).returning();
    return created;
  },

  async getMarketplaceRequest(id: number) {
    const [row] = await db
      .select({
        request: marketplaceRequests,
        listingSellerId: marketplaceListings.sellerId,
        listingStatus: marketplaceListings.status,
        listingTitle: marketplaceListings.title,
        listingInventorySource: marketplaceListings.inventorySource,
      })
      .from(marketplaceRequests)
      .innerJoin(marketplaceListings, eq(marketplaceRequests.listingId, marketplaceListings.id))
      .where(eq(marketplaceRequests.id, id));
    return row || null;
  },

  async getMarketplaceRequestsForSeller(sellerId: number): Promise<MarketplaceRequestWithListing[]> {
    const rows = await db
      .select({
        request: marketplaceRequests,
        listingTitle: marketplaceListings.title,
        listingPriceCents: marketplaceListings.priceCents,
        listingImageUrl: marketplaceListings.imageUrl,
        listingStatus: marketplaceListings.status,
        listingInventorySource: marketplaceListings.inventorySource,
        listingPickupLocation: marketplaceListings.pickupLocation,
        listingAllowPickup: marketplaceListings.allowPickup,
        listingAllowShipping: marketplaceListings.allowShipping,
        listingShippingCostCents: marketplaceListings.shippingCostCents,
        sellerId: marketplaceListings.sellerId,
        acceptsInPerson: marketplaceListings.acceptsInPerson,
        acceptsVenmo: marketplaceListings.acceptsVenmo,
        venmoHandle: marketplaceListings.venmoHandle,
        acceptsCashApp: marketplaceListings.acceptsCashApp,
        cashAppTag: marketplaceListings.cashAppTag,
        acceptsPaypal: marketplaceListings.acceptsPaypal,
        paypalHandle: marketplaceListings.paypalHandle,
        acceptsZelle: marketplaceListings.acceptsZelle,
        zelleInfo: marketplaceListings.zelleInfo,
        sellerDisplayName: users.displayName,
        sellerUsername: users.username,
      })
      .from(marketplaceRequests)
      .innerJoin(marketplaceListings, eq(marketplaceRequests.listingId, marketplaceListings.id))
      .innerJoin(users, eq(marketplaceListings.sellerId, users.id))
      .where(eq(marketplaceListings.sellerId, sellerId))
      .orderBy(desc(marketplaceRequests.updatedAt), desc(marketplaceRequests.createdAt));

    const msgCounts = await db
      .select({
        requestId: marketplaceRequestMessages.requestId,
        count: sql<number>`count(*)::int`,
      })
      .from(marketplaceRequestMessages)
      .groupBy(marketplaceRequestMessages.requestId);
    const msgCountMap = new Map(msgCounts.map((m) => [m.requestId, m.count]));

    return rows.map((row) => ({
      ...row.request,
      listingTitle: row.listingTitle,
      listingPriceCents: row.listingPriceCents,
      listingImageUrl: row.listingImageUrl,
      listingStatus: row.listingStatus,
      listingInventorySource: row.listingInventorySource,
      listingPickupLocation: row.listingPickupLocation,
      listingAllowPickup: row.listingAllowPickup,
      listingAllowShipping: row.listingAllowShipping,
      listingShippingCostCents: row.listingShippingCostCents,
      sellerName: row.sellerDisplayName || row.sellerUsername,
      sellerId: row.sellerId,
      acceptsInPerson: row.acceptsInPerson,
      acceptsVenmo: row.acceptsVenmo,
      venmoHandle: row.venmoHandle,
      acceptsCashApp: row.acceptsCashApp,
      cashAppTag: row.cashAppTag,
      acceptsPaypal: row.acceptsPaypal,
      paypalHandle: row.paypalHandle,
      acceptsZelle: row.acceptsZelle,
      zelleInfo: row.zelleInfo,
      messageCount: msgCountMap.get(row.request.id) ?? 0,
    }));
  },

  async getMarketplaceRequestsByBuyer(buyerId: number): Promise<MarketplaceRequestWithListing[]> {
    const rows = await db
      .select({
        request: marketplaceRequests,
        listingTitle: marketplaceListings.title,
        listingPriceCents: marketplaceListings.priceCents,
        listingImageUrl: marketplaceListings.imageUrl,
        listingStatus: marketplaceListings.status,
        listingInventorySource: marketplaceListings.inventorySource,
        listingPickupLocation: marketplaceListings.pickupLocation,
        listingAllowPickup: marketplaceListings.allowPickup,
        listingAllowShipping: marketplaceListings.allowShipping,
        listingShippingCostCents: marketplaceListings.shippingCostCents,
        sellerId: marketplaceListings.sellerId,
        acceptsInPerson: marketplaceListings.acceptsInPerson,
        acceptsVenmo: marketplaceListings.acceptsVenmo,
        venmoHandle: marketplaceListings.venmoHandle,
        acceptsCashApp: marketplaceListings.acceptsCashApp,
        cashAppTag: marketplaceListings.cashAppTag,
        acceptsPaypal: marketplaceListings.acceptsPaypal,
        paypalHandle: marketplaceListings.paypalHandle,
        acceptsZelle: marketplaceListings.acceptsZelle,
        zelleInfo: marketplaceListings.zelleInfo,
        sellerDisplayName: users.displayName,
        sellerUsername: users.username,
      })
      .from(marketplaceRequests)
      .innerJoin(marketplaceListings, eq(marketplaceRequests.listingId, marketplaceListings.id))
      .innerJoin(users, eq(marketplaceListings.sellerId, users.id))
      .where(eq(marketplaceRequests.buyerId, buyerId))
      .orderBy(desc(marketplaceRequests.updatedAt), desc(marketplaceRequests.createdAt));

    const msgCounts = await db
      .select({
        requestId: marketplaceRequestMessages.requestId,
        count: sql<number>`count(*)::int`,
      })
      .from(marketplaceRequestMessages)
      .groupBy(marketplaceRequestMessages.requestId);
    const msgCountMap = new Map(msgCounts.map((m) => [m.requestId, m.count]));

    return rows.map((row) => ({
      ...row.request,
      listingTitle: row.listingTitle,
      listingPriceCents: row.listingPriceCents,
      listingImageUrl: row.listingImageUrl,
      listingStatus: row.listingStatus,
      listingInventorySource: row.listingInventorySource,
      listingPickupLocation: row.listingPickupLocation,
      listingAllowPickup: row.listingAllowPickup,
      listingAllowShipping: row.listingAllowShipping,
      listingShippingCostCents: row.listingShippingCostCents,
      sellerName: row.sellerDisplayName || row.sellerUsername,
      sellerId: row.sellerId,
      acceptsInPerson: row.acceptsInPerson,
      acceptsVenmo: row.acceptsVenmo,
      venmoHandle: row.venmoHandle,
      acceptsCashApp: row.acceptsCashApp,
      cashAppTag: row.cashAppTag,
      acceptsPaypal: row.acceptsPaypal,
      paypalHandle: row.paypalHandle,
      acceptsZelle: row.acceptsZelle,
      zelleInfo: row.zelleInfo,
      messageCount: msgCountMap.get(row.request.id) ?? 0,
    }));
  },

  async updateMarketplaceRequest(
    id: number,
    data: Partial<{
      status: string;
      offerAmountCents: number;
      lastOfferBy: string;
      counterNote: string | null;
    }>
  ) {
    const [updated] = await db
      .update(marketplaceRequests)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(marketplaceRequests.id, id))
      .returning();
    return updated || null;
  },

  async hasOtherAcceptedMarketplaceRequests(listingId: number, excludeRequestId: number): Promise<boolean> {
    const rows = await db
      .select({ id: marketplaceRequests.id })
      .from(marketplaceRequests)
      .where(
        and(
          eq(marketplaceRequests.listingId, listingId),
          eq(marketplaceRequests.status, "accepted"),
          sql`${marketplaceRequests.id} != ${excludeRequestId}`
        )
      )
      .limit(1);
    return rows.length > 0;
  },

  async getMarketplaceRequestMessages(
    requestId: number,
    sellerId: number,
    buyerId: number | null
  ): Promise<MarketplaceRequestMessageWithSender[]> {
    const rows = await db
      .select({
        message: marketplaceRequestMessages,
        senderDisplayName: users.displayName,
        senderUsername: users.username,
      })
      .from(marketplaceRequestMessages)
      .innerJoin(users, eq(marketplaceRequestMessages.senderId, users.id))
      .where(eq(marketplaceRequestMessages.requestId, requestId))
      .orderBy(marketplaceRequestMessages.createdAt, marketplaceRequestMessages.id);

    return rows.map((row) => ({
      ...row.message,
      senderName: row.senderDisplayName || row.senderUsername,
      senderUsername: row.senderUsername,
      senderRole:
        row.message.senderId === sellerId
          ? "seller"
          : row.message.senderId === buyerId
            ? "buyer"
            : "admin",
    }));
  },

  async createMarketplaceRequestMessage(data: {
    requestId: number;
    senderId: number;
    body: string;
    messageType?: string;
  }) {
    const [created] = await db
      .insert(marketplaceRequestMessages)
      .values({
        requestId: data.requestId,
        senderId: data.senderId,
        body: data.body,
        messageType: data.messageType || "chat",
      })
      .returning();
    return created;
  },
};
