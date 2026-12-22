import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { storage, comparePassword, hashPassword } from "./storage";
import { scrapePdgaRating, scrapePdgaPlayerHistory } from "./scraper";
import connectPgSimple from "connect-pg-simple";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import {
  registerUserSchema, insertThreadSchema, insertCommentSchema,
  insertAnnouncementSchema, insertOfficerSchema, insertSponsorSchema,
  insertHistoryEventSchema, insertLeagueSchema, updateProfileSchema,
  insertMembershipApplicationSchema, insertMarketplaceListingSchema,
  updateMarketplaceListingSchema, insertMarketplaceRequestSchema, marketplaceRequestActionSchema,
  insertMarketplaceRequestMessageSchema,
  CLUB_SHIRT_INVENTORY_SOURCE,
} from "@shared/schema";
import { sendMembershipConfirmation, sendPasswordResetEmail, sendPasswordSetupEmail, isEmailConfigured, sendLeagueEventReminder, sendWeeklyDigest, sendNewAnnouncementNotification, sendNewForumThreadNotification } from "./email";
import cron from "node-cron";

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function compareListingPrices(
  a: number | null | undefined,
  b: number | null | undefined,
  direction: "asc" | "desc",
): number {
  const aMissing = a == null;
  const bMissing = b == null;
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;
  return direction === "asc" ? a - b : b - a;
}

function isAdminUser(user: { role?: string | null } | null | undefined): boolean {
  return user?.role === "admin" || user?.role === "superadmin";
}

function emptyToNull(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function formatVariantLabel(material?: string | null, size?: string | null): string | null {
  const parts = [material, size].map((part) => part?.trim()).filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function resolveListingApparelFields(opts: {
  category: string;
  apparelSize?: string | null;
  apparelMaterial?: string | null;
  inventorySource?: string | null;
  isAdmin: boolean;
  inventorySourceProvided: boolean;
}): { apparelSize: string | null; apparelMaterial: string | null; inventorySource: string | null; error?: string; status?: number } {
  const isApparel = opts.category === "Apparel";
  if (!isApparel) {
    return { apparelSize: null, apparelMaterial: null, inventorySource: null };
  }

  if (opts.inventorySourceProvided && opts.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE && !opts.isAdmin) {
    return {
      apparelSize: null,
      apparelMaterial: null,
      inventorySource: null,
      error: "Only admins can sync a listing with Admin Shirt Inventory",
      status: 403,
    };
  }

  const inventorySource =
    opts.isAdmin && opts.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE
      ? CLUB_SHIRT_INVENTORY_SOURCE
      : null;

  if (inventorySource === CLUB_SHIRT_INVENTORY_SOURCE) {
    return { apparelSize: null, apparelMaterial: null, inventorySource };
  }

  return {
    apparelSize: emptyToNull(opts.apparelSize),
    apparelMaterial: emptyToNull(opts.apparelMaterial),
    inventorySource: null,
  };
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${crypto.randomBytes(16).toString("hex")}${ext}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = /\.(jpg|jpeg|png|gif|webp|mp4|webm|mov)$/i;
    const allowedMime = /^(image\/(jpeg|png|gif|webp)|video\/(mp4|webm|quicktime))$/;
    if (allowedExt.test(path.extname(file.originalname)) && allowedMime.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image and video files are allowed"));
    }
  },
});

const uploadPdf = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${crypto.randomBytes(16).toString("hex")}${ext}`);
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf" && path.extname(file.originalname).toLowerCase() === ".pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"));
    }
  },
});

const PgSession = connectPgSimple(session);

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = req.user as any;
  if (user.isBanned) {
    return res.status(403).json({ message: "Account is banned" });
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = req.user as any;
  if (user.role !== "admin" && user.role !== "superadmin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
}

function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = req.user as any;
  if (user.role !== "superadmin") {
    return res.status(403).json({ message: "Superadmin access required" });
  }
  next();
}

function requireModerator(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = req.user as any;
  if (user.isBanned) {
    return res.status(403).json({ message: "Account is banned" });
  }
  if (user.role !== "moderator" && user.role !== "admin") {
    return res.status(403).json({ message: "Moderator access required" });
  }
  next();
}

function requireHistorian(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = req.user as any;
  if (user.isBanned) {
    return res.status(403).json({ message: "Account is banned" });
  }
  if (user.role !== "historian" && user.role !== "admin") {
    return res.status(403).json({ message: "Historian access required" });
  }
  next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use("/uploads", (await import("express")).default.static(uploadsDir));

  // Keep legacy /api/shop/* clients working after the Marketplace rename.
  app.use((req, _res, next) => {
    if (
      req.url === "/api/shop" ||
      req.url.startsWith("/api/shop/") ||
      req.url.startsWith("/api/shop?")
    ) {
      req.url = "/api/marketplace" + req.url.slice("/api/shop".length);
    }
    next();
  });

  app.set("trust proxy", 1);

  app.use(
    session({
      store: new PgSession({
        conString: process.env.DATABASE_URL,
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET!,
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user) return done(null, false, { message: "Invalid username or password" });
        if (user.mustSetPassword) return done(null, false, { message: "PASSWORD_SETUP_REQUIRED" });
        const valid = await comparePassword(password, user.password);
        if (!valid) return done(null, false, { message: "Invalid username or password" });
        if (user.isBanned) return done(null, false, { message: "Account is banned" });
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    })
  );

  passport.serializeUser((user: any, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user || null);
    } catch (err) {
      done(err);
    }
  });

  app.post("/api/auth/register", async (req, res, next) => {
    try {
      const parsed = registerUserSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      const { username, password, email } = parsed.data;

      const existing = await storage.getUserByUsername(username);
      if (existing) return res.status(400).json({ message: "Username already taken" });

      const existingEmail = await storage.getUserByEmail(email);
      if (existingEmail) return res.status(400).json({ message: "An account with that email already exists" });

      const user = await storage.createUser({ username, password, email });
      req.login(user, (err) => {
        if (err) return next(err);
        const { password: _, ...safeUser } = user;
        res.json(safeUser);
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/auth/login", (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: info?.message || "Login failed" });
      req.login(user, (err) => {
        if (err) return next(err);
        if (req.body.rememberMe === true) {
          req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000;
        } else {
          req.session.cookie.expires = false as any;
          req.session.cookie.maxAge = undefined as any;
        }
        const { password: _, ...safeUser } = user;
        res.json(safeUser);
      });
    })(req, res, next);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout(() => {
      res.json({ message: "Logged out" });
    });
  });

  app.get("/api/auth/me", (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const user = req.user as any;
    const { password: _, ...safeUser } = user;
    res.json(safeUser);
  });

  app.post("/api/auth/forgot-password", async (req, res, next) => {
    try {
      const { usernameOrEmail } = req.body;
      if (!usernameOrEmail || typeof usernameOrEmail !== "string") {
        return res.status(400).json({ message: "Username or email is required" });
      }

      await storage.deleteExpiredPasswordResetTokens();

      let user = await storage.getUserByUsername(usernameOrEmail.trim());
      if (!user && usernameOrEmail.includes("@")) {
        user = await storage.getUserByEmail(usernameOrEmail.trim());
      }

      if (!user || !user.email) {
        return res.json({ message: "If that account exists and has an email on file, a reset link has been sent." });
      }

      if (!isEmailConfigured()) {
        return res.status(503).json({ message: "Email is not configured on this server. Please contact an admin to reset your password." });
      }

      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await storage.createPasswordResetToken(user.id, token, expiresAt);

      const protocol = req.headers["x-forwarded-proto"] || req.protocol;
      const host = req.headers["x-forwarded-host"] || req.headers.host;
      const resetUrl = `${protocol}://${host}/reset-password?token=${token}`;

      await sendPasswordResetEmail({ to: user.email, username: user.username, resetUrl });

      res.json({ message: "If that account exists and has an email on file, a reset link has been sent." });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/auth/reset-password", async (req, res, next) => {
    try {
      const { token, password } = req.body;
      if (!token || typeof token !== "string") {
        return res.status(400).json({ message: "Reset token is required" });
      }
      if (!password || typeof password !== "string" || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      const record = await storage.getPasswordResetToken(token);
      if (!record) {
        return res.status(400).json({ message: "Invalid or expired reset link" });
      }
      if (new Date() > record.expiresAt) {
        await storage.deletePasswordResetToken(token);
        return res.status(400).json({ message: "This reset link has expired. Please request a new one." });
      }

      const hashedPassword = await hashPassword(password);
      await storage.updateUser(record.userId, { password: hashedPassword, mustSetPassword: false });
      await storage.deletePasswordResetToken(token);

      res.json({ message: "Password updated successfully. You can now log in." });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/auth/profile", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      const { displayName, email, isPrivate, emailNotifications, emailWeeklyUpdates, emailNewAnnouncements, emailNewForumThreads, udiscUsername, pdgaNumber, profilePicture } = parsed.data;
      const updateData: Record<string, any> = {
        displayName: displayName || null,
        email: email || null,
        isPrivate: isPrivate ?? false,
        emailNotifications: emailNotifications ?? false,
        emailWeeklyUpdates: emailWeeklyUpdates ?? false,
        emailNewAnnouncements: emailNewAnnouncements ?? false,
        emailNewForumThreads: emailNewForumThreads ?? false,
        udiscUsername: udiscUsername || null,
        pdgaNumber: pdgaNumber || null,
      };
      if (profilePicture !== undefined) {
        updateData.profilePicture = profilePicture;
      }
      if (pdgaNumber && pdgaNumber !== user.pdgaNumber) {
        const rating = await scrapePdgaRating(pdgaNumber);
        updateData.pdgaRating = rating;
      } else if (!pdgaNumber) {
        updateData.pdgaRating = null;
      }
      const updated = await storage.updateUser(user.id, updateData);
      await storage.unlinkLeaguePlayersFromUser(user.id);
      if (updated.udiscUsername) {
        await storage.linkLeaguePlayersByUdiscUsername(user.id, updated.udiscUsername);
      }
      const { password: _, ...safeUser } = updated;
      res.json(safeUser);

      if (pdgaNumber && pdgaNumber !== user.pdgaNumber) {
        scrapePdgaPlayerHistory(user.id, pdgaNumber).catch((err) =>
          console.error("[PDGA] Background history scrape failed:", err.message)
        );
      }
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/forums", requireAuth, async (req, res, next) => {
    try {
      const threads = await storage.getThreads();
      res.json(threads);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/forums/recent", async (req, res, next) => {
    try {
      const threads = await storage.getRecentThreads();
      res.json(threads);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/forums/:id", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const thread = await storage.getThread(Number(req.params.id), user.id);
      if (!thread) return res.status(404).json({ message: "Thread not found" });
      const poll = await storage.getPollForThread(thread.id, user.id);
      res.json({ ...thread, poll });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/forums", requireAuth, upload.array("attachments", 10), async (req, res, next) => {
    try {
      const user = req.user as any;
      const { title, content, pollQuestion, pollOptions } = req.body;
      if (!title?.trim() || !content?.trim()) return res.status(400).json({ message: "Title and content required" });
      const files = req.files as Express.Multer.File[] | undefined;
      const attachments = files?.map(f => `/uploads/${f.filename}`) || [];
      let parsedPollOptions: string[] = [];
      if (pollOptions) {
        try {
          parsedPollOptions = JSON.parse(pollOptions).map((o: string) => String(o).trim()).filter((o: string) => o.length > 0);
        } catch { parsedPollOptions = []; }
      }
      if (pollQuestion?.trim() && parsedPollOptions.length < 2) {
        return res.status(400).json({ message: "Poll requires at least 2 non-empty options" });
      }
      const hasPoll = pollQuestion?.trim() && parsedPollOptions.length >= 2;
      const thread = await storage.createThread({
        title: title.trim(),
        content: content.trim(),
        authorId: user.id,
        attachments,
        ...(hasPoll ? { pollQuestion: pollQuestion.trim() } : {}),
      });
      if (hasPoll) {
        await storage.createPollOptions(thread.id, parsedPollOptions);
      }
      res.json(thread);

      // Fire-and-forget: email users subscribed to new forum thread notifications
      const authorDisplay = user.displayName || user.username;
      storage.getUsersWithEmailPreference("emailNewForumThreads").then((subscribers) => {
        for (const sub of subscribers) {
          if (!sub.email || sub.id === user.id) continue;
          sendNewForumThreadNotification({
            to: sub.email,
            displayName: sub.displayName || sub.username,
            threadTitle: title.trim(),
            authorName: authorDisplay,
            threadId: thread.id,
          }).catch((err) => console.error("[Email] Forum thread notification failed:", err.message));
        }
      }).catch((err) => console.error("[Email] Failed to fetch forum thread subscribers:", err.message));
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/forums/:id", requireModerator, async (req, res, next) => {
    try {
      const { title, content } = req.body;
      if (!title?.trim() && !content?.trim()) return res.status(400).json({ message: "Title or content required" });
      const updates: any = {};
      if (title?.trim()) updates.title = title.trim();
      if (content?.trim()) updates.content = content.trim();
      const thread = await storage.updateThread(Number(req.params.id), updates);
      res.json(thread);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/forums/:id", requireModerator, async (req, res, next) => {
    try {
      await storage.deleteThread(Number(req.params.id));
      res.json({ message: "Deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/forums/:id/comments", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const comments = await storage.getComments(Number(req.params.id), user.id);
      res.json(comments);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/forums/:id/comments", requireAuth, upload.array("attachments", 10), async (req, res, next) => {
    try {
      const user = req.user as any;
      const { content } = req.body;
      if (!content?.trim()) return res.status(400).json({ message: "Content required" });
      const files = req.files as Express.Multer.File[] | undefined;
      const attachments = files?.map(f => `/uploads/${f.filename}`) || [];
      const comment = await storage.createComment({
        content: content.trim(),
        threadId: Number(req.params.id),
        authorId: user.id,
        attachments,
      });
      res.json(comment);
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/forums/comments/:id", requireModerator, async (req, res, next) => {
    try {
      const { content } = req.body;
      if (!content?.trim()) return res.status(400).json({ message: "Content required" });
      const comment = await storage.updateComment(Number(req.params.id), { content: content.trim() });
      res.json(comment);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/forums/comments/:id", requireModerator, async (req, res, next) => {
    try {
      await storage.deleteComment(Number(req.params.id));
      res.json({ message: "Deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/forums/react", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const { type, threadId, commentId } = req.body;
      if (!type || (!threadId && !commentId)) return res.status(400).json({ message: "Invalid reaction" });
      await storage.toggleReaction(user.id, type, threadId, commentId);
      res.json({ message: "OK" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/forums/:id/vote", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const threadId = Number(req.params.id);
      const { optionId } = req.body;
      if (!optionId) return res.status(400).json({ message: "Option required" });
      const result = await storage.votePoll(threadId, optionId, user.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/announcements", async (req, res, next) => {
    try {
      res.json(await storage.getAnnouncements());
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/club/info", async (req, res, next) => {
    try {
      const info = await storage.getClubInfo();
      res.json(info || { summary: "" });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/club/officers", async (req, res, next) => {
    try {
      res.json(await storage.getOfficers());
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/club/sponsors", async (req, res, next) => {
    try {
      res.json(await storage.getSponsors());
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/history/years", async (_req, res, next) => {
    try {
      res.json(await storage.getHistoryYears());
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/history/:year", async (req, res, next) => {
    try {
      res.json(await storage.getHistoryEvents(Number(req.params.year)));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/calendar-events", async (req, res, next) => {
    try {
      res.json(await storage.getAllLeagueEvents());
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/leagues", async (req, res, next) => {
    try {
      res.json(await storage.getLeagues());
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/leagues/auto-scrape", async (req, res, next) => {
    try {
      const logs = await storage.getScrapeLog();
      const lastCompleted = logs.find((l) => l.status === "completed" || l.completedAt !== null);
      const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
      const now = Date.now();
      const lastScrapeAt = lastCompleted?.completedAt ?? lastCompleted?.startedAt ?? null;
      const shouldScrape = !lastScrapeAt || now - new Date(lastScrapeAt).getTime() > FOUR_HOURS_MS;

      if (shouldScrape) {
        import("./scraper").then(({ scrapeAllLeagues, scrapeLeagueStandingsFromUrl }) => {
          scrapeAllLeagues()
            .then(async () => {
              const allLeagues = await storage.getLeagues();
              for (const league of allLeagues.filter((l) => l.isActive && l.udiscUrl)) {
                try {
                  await scrapeLeagueStandingsFromUrl(league.id);
                } catch (e: any) {
                  console.log(`[AutoScrape] Standings error for ${league.name}: ${e.message}`);
                }
              }
              console.log("[AutoScrape] Auto-scrape completed successfully");
            })
            .catch((e: any) => console.error("[AutoScrape] Auto-scrape failed:", e.message));
        });
        res.json({ triggered: true, lastScrapeAt });
      } else {
        res.json({ triggered: false, lastScrapeAt });
      }
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/leagues/:id", async (req, res, next) => {
    try {
      const league = await storage.getLeague(Number(req.params.id));
      if (!league) return res.status(404).json({ message: "Not found" });
      res.json(league);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/leagues/:id/events", async (req, res, next) => {
    try {
      res.json(await storage.getLeagueEvents(Number(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/leagues/:id/players", async (req, res, next) => {
    try {
      res.json(await storage.getLeaguePlayers(Number(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/leagues/:id/standings", async (req, res, next) => {
    try {
      res.json(await storage.getLeagueStandings(Number(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/leagues/:id/leaderboard", async (req, res, next) => {
    try {
      res.json(await storage.getLeagueLeaderboard(Number(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/events/upcoming", async (req, res, next) => {
    try {
      res.json(await storage.getUpcomingEvents());
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/events/:id", async (req, res, next) => {
    try {
      const event = await storage.getEvent(Number(req.params.id));
      if (!event) return res.status(404).json({ message: "Not found" });
      res.json(event);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/events/:id/results", async (req, res, next) => {
    try {
      res.json(await storage.getEventResults(Number(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/players/:id", async (req, res, next) => {
    try {
      const player = await storage.getPlayer(Number(req.params.id));
      if (!player) return res.status(404).json({ message: "Not found" });
      res.json(player);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/players/:id/results", async (req, res, next) => {
    try {
      res.json(await storage.getPlayerResults(Number(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/hit-counter", async (req, res, next) => {
    try {
      const shouldIncrement = !(req.session as any).visitCounted;
      const count = await storage.getHitCount(shouldIncrement);
      if (shouldIncrement) {
        (req.session as any).visitCounted = true;
      }
      res.json({ count });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/users/:id/profile", async (req, res, next) => {
    try {
      const user = await storage.getUser(Number(req.params.id));
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.isPrivate) {
        return res.json({
          id: user.id,
          username: user.username,
          isPrivate: true,
        });
      }
      const year = new Date().getFullYear();
      const membership = await storage.getUserMembershipForYear(user.id, year);
      const isMember = !!(membership && membership.duesPaid);
      res.json({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
        udiscUsername: user.udiscUsername,
        pdgaNumber: user.pdgaNumber,
        pdgaRating: user.pdgaRating,
        createdAt: user.createdAt,
        isPrivate: false,
        isMember,
        memberYear: isMember ? year : null,
      });

      // Trigger a background PDGA scrape if the user has a PDGA number and
      // it hasn't been scraped in the last 30 days.
      if (user.pdgaNumber) {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const needsScrape = !user.pdgaLastScraped || user.pdgaLastScraped < thirtyDaysAgo;
        if (needsScrape) {
          // Mark as scraped now to prevent duplicate concurrent scrapes
          await storage.updateUser(user.id, { pdgaLastScraped: new Date() });
          (async () => {
            try {
              const rating = await scrapePdgaRating(user.pdgaNumber!);
              if (rating !== null) {
                await storage.updateUser(user.id, { pdgaRating: rating });
              }
              await scrapePdgaPlayerHistory(user.id, user.pdgaNumber!);
            } catch (err: any) {
              console.error(`[PDGA] Auto-scrape failed for user ${user.id}:`, err.message);
            }
          })();
        }
      }
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/users/:id/league-stats", async (req, res, next) => {
    try {
      const user = await storage.getUser(Number(req.params.id));
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.isPrivate) return res.json({ private: true });
      const stats = await storage.getUserLeagueStats(user.id);
      res.json(stats);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/users/:id/pdga-results", async (req, res, next) => {
    try {
      const user = await storage.getUser(Number(req.params.id));
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.isPrivate) return res.json({ private: true, results: [] });
      const results = await storage.getPdgaPlayerEvents(user.id);
      res.json({ results });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/pdga/refresh", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      if (!user.pdgaNumber) {
        return res.status(400).json({ message: "No PDGA number set on your profile" });
      }
      res.json({ message: "PDGA history refresh started in the background" });
      scrapePdgaPlayerHistory(user.id, user.pdgaNumber).catch((err) =>
        console.error("[PDGA] Refresh failed:", err.message)
      );
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/search/:q", async (req, res, next) => {
    try {
      const q = req.params.q || "";
      if (!q.trim()) return res.json([]);
      const results = await storage.search(q.trim());
      res.json(results);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/announcements", requireAdmin, async (req, res, next) => {
    try {
      const user = req.user as any;
      const parsed = insertAnnouncementSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      const { title, content, imageUrl, imageCaption, type } = parsed.data;
      const a = await storage.createAnnouncement({ title, content, imageUrl, imageCaption, type: type || "custom", authorId: user.id });
      res.json(a);

      // Fire-and-forget: email users subscribed to new announcement notifications
      storage.getUsersWithEmailPreference("emailNewAnnouncements").then((subscribers) => {
        for (const sub of subscribers) {
          if (!sub.email) continue;
          sendNewAnnouncementNotification({
            to: sub.email,
            displayName: sub.displayName || sub.username,
            title: a.title,
            content: a.content,
          }).catch((err) => console.error("[Email] Announcement notification failed:", err.message));
        }
      }).catch((err) => console.error("[Email] Failed to fetch announcement subscribers:", err.message));
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/admin/announcements/:id", requireAdmin, async (req, res, next) => {
    try {
      await storage.deleteAnnouncement(Number(req.params.id));
      res.json({ message: "Deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.put("/api/admin/club/info", requireSuperAdmin, async (req, res, next) => {
    try {
      const { summary } = req.body;
      await storage.upsertClubInfo(summary);
      res.json({ message: "Updated" });
    } catch (err) {
      next(err);
    }
  });


  app.post("/api/admin/club/officers", requireSuperAdmin, async (req, res, next) => {
    try {
      const { name, position, bio, imageUrl, sortOrder, userId } = req.body;
      const o = await storage.createOfficer({
        name,
        position,
        bio: bio || null,
        imageUrl: imageUrl || null,
        sortOrder: sortOrder ?? 0,
        userId: userId || null,
      });
      res.json(o);
    } catch (err) {
      next(err);
    }
  });

  app.put("/api/admin/club/officers/reorder", requireSuperAdmin, async (req, res, next) => {
    try {
      const { orders } = req.body;
      if (!Array.isArray(orders)) return res.status(400).json({ message: "Invalid orders" });
      await storage.updateOfficerOrders(orders);
      res.json({ message: "Reordered" });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/admin/club/officers/:id", requireSuperAdmin, async (req, res, next) => {
    try {
      const { name, position, bio, imageUrl, userId } = req.body;
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (position !== undefined) updates.position = position;
      if (bio !== undefined) updates.bio = bio || null;
      if (imageUrl !== undefined) updates.imageUrl = imageUrl || null;
      if (userId !== undefined) updates.userId = userId || null;
      const o = await storage.updateOfficer(Number(req.params.id), updates);
      res.json(o);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/admin/club/officers/:id", requireSuperAdmin, async (req, res, next) => {
    try {
      await storage.deleteOfficer(Number(req.params.id));
      res.json({ message: "Deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/club/sponsors", requireSuperAdmin, async (req, res, next) => {
    try {
      const s = await storage.createSponsor(req.body);
      res.json(s);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/admin/club/sponsors/:id", requireSuperAdmin, async (req, res, next) => {
    try {
      await storage.deleteSponsor(Number(req.params.id));
      res.json({ message: "Deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/history", requireHistorian, async (req, res, next) => {
    try {
      const e = await storage.createHistoryEvent(req.body);
      res.json(e);
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/admin/history/:id", requireHistorian, async (req, res, next) => {
    try {
      const { year, title, description, imageUrl, imageCaption } = req.body;
      const updates: any = {};
      if (year !== undefined) updates.year = year;
      if (title?.trim()) updates.title = title.trim();
      if (description?.trim()) updates.description = description.trim();
      if (imageUrl !== undefined) updates.imageUrl = imageUrl || null;
      if (imageCaption !== undefined) updates.imageCaption = imageCaption || null;
      const e = await storage.updateHistoryEvent(Number(req.params.id), updates);
      res.json(e);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/admin/history/:id", requireHistorian, async (req, res, next) => {
    try {
      await storage.deleteHistoryEvent(Number(req.params.id));
      res.json({ message: "Deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/admin/users", requireAdmin, async (req, res, next) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users.map((u) => {
        const { password: _, ...safe } = u;
        return safe;
      }));
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/users/:id/ban", requireSuperAdmin, async (req, res, next) => {
    try {
      const { action, reason } = req.body;
      const userId = Number(req.params.id);
      if (action === "ban") {
        await storage.updateUser(userId, { isBanned: true, banReason: reason || "Admin action" });
      } else {
        await storage.updateUser(userId, { isBanned: false, banReason: null, banExpiry: null });
      }
      res.json({ message: "Updated" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/users/:id/role", requireSuperAdmin, async (req, res, next) => {
    try {
      const { role } = req.body;
      const validRoles = ["user", "moderator", "historian", "admin", "superadmin"];
      if (!validRoles.includes(role)) {
        return res.status(400).json({ message: "Invalid role" });
      }
      await storage.updateUser(Number(req.params.id), { role });
      res.json({ message: "Updated" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/leagues", requireSuperAdmin, async (req, res, next) => {
    try {
      const l = await storage.createLeague(req.body);
      res.json(l);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/admin/leagues/:id", requireSuperAdmin, async (req, res, next) => {
    try {
      await storage.deleteLeague(Number(req.params.id));
      res.json({ message: "Deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/leagues/:id/clear", requireSuperAdmin, async (req, res, next) => {
    try {
      await storage.clearLeagueData(Number(req.params.id));
      res.json({ message: "League data cleared" });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/pdga/refresh-all", requireAdmin, async (req, res, next) => {
    try {
      const allUsers = await storage.getAllUsers();
      const usersWithPdga = allUsers.filter((u) => u.pdgaNumber);
      res.json({ message: `Scraping PDGA history for ${usersWithPdga.length} player(s)`, count: usersWithPdga.length });
      for (const u of usersWithPdga) {
        scrapePdgaPlayerHistory(u.id, u.pdgaNumber!, true).catch((err) =>
          console.error(`[PDGA] Scrape failed for user ${u.id}:`, err.message)
        );
      }
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/admin/scrape-health", requireAdmin, async (req, res, next) => {
    try {
      res.json(await storage.getScrapeLog());
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/scrape-now", requireAdmin, async (req, res, next) => {
    try {
      const { scrapeAllLeagues, scrapeLeagueStandingsFromUrl } = await import("./scraper");
      const result = await scrapeAllLeagues();
      const allLeagues = await storage.getLeagues();
      const activeLeagues = allLeagues.filter((l) => l.isActive && l.udiscUrl);
      let standingsSaved = 0;
      for (const league of activeLeagues) {
        try {
          const sr = await scrapeLeagueStandingsFromUrl(league.id);
          standingsSaved += sr.playersScraped;
        } catch (e: any) {
          console.log(`[Scraper] Standings error for ${league.name}: ${e.message}`);
        }
      }
      res.json({
        message: `Scrape completed: ${result.totalEventsScraped} events, ${result.totalPlayersScraped} results, ${standingsSaved} standings saved`,
        ...result,
        standingsSaved,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/leagues/:id/scrape-leaderboard", requireAdmin, async (req, res, next) => {
    try {
      const { scrapeLeagueLeaderboard } = await import("./scraper");
      const result = await scrapeLeagueLeaderboard(Number(req.params.id));
      res.json({
        message: `Leaderboard scrape completed: ${result.eventsScraped} events, ${result.playersScraped} results scraped`,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/leagues/:id/scrape-standings", requireAdmin, async (req, res, next) => {
    try {
      const { scrapeLeagueStandingsFromUrl } = await import("./scraper");
      const result = await scrapeLeagueStandingsFromUrl(Number(req.params.id));
      if (result.error) return res.status(400).json({ message: result.error });
      res.json({ message: `Standings scrape completed: ${result.playersScraped} entries saved`, ...result });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/admin/transaction-categories", requireAdmin, async (req, res, next) => {
    try {
      res.json(await storage.getTransactionCategories());
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/transaction-categories", requireAdmin, async (req, res, next) => {
    try {
      const { name } = req.body;
      if (!name || typeof name !== "string" || !name.trim()) {
        return res.status(400).json({ message: "Category name is required" });
      }
      const cat = await storage.createTransactionCategory(name.trim());
      res.json(cat);
    } catch (err: any) {
      if (err?.code === "23505") return res.status(409).json({ message: "A category with that name already exists" });
      next(err);
    }
  });

  app.patch("/api/admin/transaction-categories/:id", requireAdmin, async (req, res, next) => {
    try {
      const { name } = req.body;
      if (!name || typeof name !== "string" || !name.trim()) {
        return res.status(400).json({ message: "Category name is required" });
      }
      const cat = await storage.updateTransactionCategory(Number(req.params.id), name.trim());
      res.json(cat);
    } catch (err: any) {
      if (err?.code === "23505") return res.status(409).json({ message: "A category with that name already exists" });
      next(err);
    }
  });

  app.delete("/api/admin/transaction-categories/:id", requireAdmin, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const { transferToName } = req.body ?? {};
      const cats = await storage.getTransactionCategories();
      const cat = cats.find((c) => c.id === id);
      if (!cat) return res.status(404).json({ message: "Category not found" });
      const count = await storage.countTransactionsForCategory(cat.name);
      if (count > 0) {
        if (!transferToName) {
          return res.status(409).json({ message: "Category has transactions", count });
        }
        await storage.transferAndDeleteTransactionCategory(id, transferToName);
      } else {
        await storage.deleteTransactionCategory(id);
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/admin/transactions", requireAdmin, async (req, res, next) => {
    try {
      res.json(await storage.getTransactions());
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/admin/transactions", requireAdmin, async (req, res, next) => {
    try {
      const { type, category, description, amount, leagueEventId } = req.body;
      if (!type || !category || !description || amount == null) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      const currentUser = req.user as any;
      const t = await storage.createTransaction({
        type,
        category,
        description,
        amount,
        leagueEventId: leagueEventId || null,
        createdBy: currentUser.id,
      });
      res.json(t);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/admin/transactions/:id", requireAdmin, async (req, res, next) => {
    try {
      const currentUser = req.user as any;
      const txn = await storage.getTransactionById(Number(req.params.id));
      if (!txn) return res.status(404).json({ message: "Transaction not found" });
      if (currentUser.role !== "superadmin" && txn.createdBy !== currentUser.id) {
        return res.status(403).json({ message: "You can only delete your own transactions" });
      }
      await storage.deleteTransaction(Number(req.params.id));
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/admin/league-events", requireAdmin, async (req, res, next) => {
    try {
      res.json(await storage.getAllLeagueEvents());
    } catch (err) {
      next(err);
    }
  });

  // Kanban routes
  app.get("/api/admin/kanban/board", requireAdmin, async (req, res, next) => {
    try {
      res.json(await storage.getKanbanBoard());
    } catch (err) { next(err); }
  });

  app.post("/api/admin/kanban/buckets", requireAdmin, async (req, res, next) => {
    try {
      const { name, color, sortOrder } = req.body;
      if (!name) return res.status(400).json({ message: "Name is required" });
      res.json(await storage.createKanbanBucket({ name, color, sortOrder }));
    } catch (err) { next(err); }
  });

  app.patch("/api/admin/kanban/buckets/:id", requireAdmin, async (req, res, next) => {
    try {
      const { name, color, sortOrder } = req.body;
      res.json(await storage.updateKanbanBucket(Number(req.params.id), { name, color, sortOrder }));
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/kanban/buckets/:id", requireAdmin, async (req, res, next) => {
    try {
      await storage.deleteKanbanBucket(Number(req.params.id));
      res.json({ success: true });
    } catch (err) { next(err); }
  });

  app.post("/api/admin/kanban/items", requireAdmin, async (req, res, next) => {
    try {
      const { bucketId, title, description, dueDate, sortOrder } = req.body;
      if (!bucketId || !title) return res.status(400).json({ message: "bucketId and title are required" });
      const item = await storage.createKanbanItem({
        bucketId: Number(bucketId),
        title,
        description,
        dueDate: dueDate ? new Date(dueDate) : null,
        sortOrder,
      });
      res.json(item);
    } catch (err) { next(err); }
  });

  app.patch("/api/admin/kanban/items/:id", requireAdmin, async (req, res, next) => {
    try {
      const { bucketId, title, description, dueDate, sortOrder } = req.body;
      const update: any = {};
      if (bucketId !== undefined) update.bucketId = Number(bucketId);
      if (title !== undefined) update.title = title;
      if (description !== undefined) update.description = description;
      if (dueDate !== undefined) update.dueDate = dueDate ? new Date(dueDate) : null;
      if (sortOrder !== undefined) update.sortOrder = sortOrder;
      res.json(await storage.updateKanbanItem(Number(req.params.id), update));
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/kanban/items/:id", requireAdmin, async (req, res, next) => {
    try {
      await storage.deleteKanbanItem(Number(req.params.id));
      res.json({ success: true });
    } catch (err) { next(err); }
  });

  app.post("/api/admin/kanban/items/:id/assignees", requireAdmin, async (req, res, next) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId is required" });
      res.json(await storage.addKanbanAssignee(Number(req.params.id), Number(userId)));
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/kanban/items/:id/assignees/:userId", requireAdmin, async (req, res, next) => {
    try {
      await storage.removeKanbanAssignee(Number(req.params.id), Number(req.params.userId));
      res.json({ success: true });
    } catch (err) { next(err); }
  });

  app.post("/api/admin/kanban/subtasks", requireAdmin, async (req, res, next) => {
    try {
      const { itemId, title, sortOrder } = req.body;
      if (!itemId || !title) return res.status(400).json({ message: "itemId and title are required" });
      res.json(await storage.createKanbanSubtask({ itemId: Number(itemId), title, sortOrder }));
    } catch (err) { next(err); }
  });

  app.patch("/api/admin/kanban/subtasks/:id", requireAdmin, async (req, res, next) => {
    try {
      const { title, isCompleted, sortOrder } = req.body;
      const update: any = {};
      if (title !== undefined) update.title = title;
      if (isCompleted !== undefined) update.isCompleted = isCompleted;
      if (sortOrder !== undefined) update.sortOrder = sortOrder;
      res.json(await storage.updateKanbanSubtask(Number(req.params.id), update));
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/kanban/subtasks/:id", requireAdmin, async (req, res, next) => {
    try {
      await storage.deleteKanbanSubtask(Number(req.params.id));
      res.json({ success: true });
    } catch (err) { next(err); }
  });

  // Kanban label routes
  app.get("/api/admin/kanban/labels", requireAdmin, async (req, res, next) => {
    try { res.json(await storage.getKanbanLabels()); } catch (err) { next(err); }
  });

  app.post("/api/admin/kanban/labels", requireAdmin, async (req, res, next) => {
    try {
      const { name, color } = req.body;
      if (!name) return res.status(400).json({ message: "Name is required" });
      res.json(await storage.createKanbanLabel({ name, color }));
    } catch (err) { next(err); }
  });

  app.patch("/api/admin/kanban/labels/:id", requireAdmin, async (req, res, next) => {
    try {
      const { name, color } = req.body;
      res.json(await storage.updateKanbanLabel(Number(req.params.id), { name, color }));
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/kanban/labels/:id", requireAdmin, async (req, res, next) => {
    try {
      await storage.deleteKanbanLabel(Number(req.params.id));
      res.json({ success: true });
    } catch (err) { next(err); }
  });

  app.post("/api/admin/kanban/items/:id/labels", requireAdmin, async (req, res, next) => {
    try {
      const { labelId } = req.body;
      if (!labelId) return res.status(400).json({ message: "labelId is required" });
      res.json(await storage.addKanbanItemLabel(Number(req.params.id), Number(labelId)));
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/kanban/items/:id/labels/:labelId", requireAdmin, async (req, res, next) => {
    try {
      await storage.removeKanbanItemLabel(Number(req.params.id), Number(req.params.labelId));
      res.json({ success: true });
    } catch (err) { next(err); }
  });

  // Kanban attachment routes
  app.post("/api/admin/kanban/attachments", requireAdmin, upload.single("file"), async (req, res, next) => {
    try {
      const { itemId } = req.body;
      if (!itemId || !req.file) return res.status(400).json({ message: "itemId and file are required" });
      const fileUrl = `/uploads/${req.file.filename}`;
      const fileName = req.file.originalname;
      res.json(await storage.createKanbanAttachment({ itemId: Number(itemId), fileUrl, fileName }));
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/kanban/attachments/:id", requireAdmin, async (req, res, next) => {
    try {
      await storage.deleteKanbanAttachment(Number(req.params.id));
      res.json({ success: true });
    } catch (err) { next(err); }
  });

  app.get("/api/users/search", async (req, res, next) => {
    try {
      const { username } = req.query;
      if (!username || typeof username !== "string") {
        return res.status(400).json({ message: "Username required" });
      }
      const user = await storage.searchUserByUsername(username.trim());
      if (!user) {
        return res.json({ found: false });
      }
      const hasMembership = await storage.userHasMembership(user.id);
      return res.json({ found: true, user, hasMembership });
    } catch (err) { next(err); }
  });

  app.post("/api/admin/club/membership-shirt", requireAdmin, upload.single("shirt"), async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image uploaded" });
      }
      const shirtUrl = `/uploads/${req.file.filename}`;
      await storage.updateClubMembershipShirt(shirtUrl);
      res.json({ shirtUrl });
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/club/membership-shirt", requireAdmin, async (req, res, next) => {
    try {
      await storage.updateClubMembershipShirt(null);
      res.json({ message: "Shirt image removed" });
    } catch (err) { next(err); }
  });

  app.get("/api/shirt-inventory/available", async (_req, res, next) => {
    try {
      const items = await storage.getAvailableShirtOptions();
      res.json(items);
    } catch (err) { next(err); }
  });

  app.get("/api/admin/shirt-inventory", requireAdmin, async (_req, res, next) => {
    try {
      const items = await storage.getShirtInventory();
      res.json(items);
    } catch (err) { next(err); }
  });

  app.post("/api/admin/shirt-inventory", requireAdmin, async (req, res, next) => {
    try {
      const { size, material, quantity } = req.body;
      if (!size || !material || typeof quantity !== "number" || quantity < 1) {
        return res.status(400).json({ message: "size, material, and a positive quantity are required" });
      }
      const item = await storage.addShirtInventoryItem({ size, material, quantity });
      res.status(201).json(item);
    } catch (err) { next(err); }
  });

  app.patch("/api/admin/shirt-inventory/:id", requireAdmin, async (req, res, next) => {
    try {
      const { quantity } = req.body;
      if (typeof quantity !== "number" || quantity < 0) {
        return res.status(400).json({ message: "quantity must be a non-negative number" });
      }
      const item = await storage.updateShirtInventoryItem(Number(req.params.id), quantity);
      res.json(item);
    } catch (err) { next(err); }
  });

  app.delete("/api/admin/shirt-inventory/:id", requireAdmin, async (req, res, next) => {
    try {
      await storage.deleteShirtInventoryItem(Number(req.params.id));
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  app.post("/api/membership/create-family-member", async (req, res, next) => {
    try {
      const { username, email } = req.body;
      if (!username || !email) return res.status(400).json({ message: "Username and email are required" });
      if (username.length < 3) return res.status(400).json({ message: "Username must be at least 3 characters" });
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) return res.status(400).json({ message: "A valid email address is required" });

      const existing = await storage.getUserByUsername(username);
      if (existing) return res.status(400).json({ message: "Username already taken" });
      const existingEmail = await storage.getUserByEmail(email);
      if (existingEmail) return res.status(400).json({ message: "An account with that email already exists" });

      const placeholderPassword = await hashPassword(crypto.randomBytes(32).toString("hex"));
      const user = await storage.createUser({ username, email, password: placeholderPassword, mustSetPassword: true } as any);

      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await storage.createPasswordResetToken(user.id, token, expiresAt);

      if (isEmailConfigured()) {
        const protocol = req.headers["x-forwarded-proto"] || req.protocol;
        const host = req.headers["x-forwarded-host"] || req.headers.host;
        const setupUrl = `${protocol}://${host}/reset-password?token=${token}`;
        await sendPasswordSetupEmail({ to: email, username, setupUrl }).catch((err) => {
          console.error("Failed to send password setup email:", err);
        });
      }

      res.status(201).json({ id: user.id, username: user.username, displayName: user.displayName });
    } catch (err) { next(err); }
  });

  app.get("/api/membership/status", async (req, res, next) => {
    try {
      if (!req.isAuthenticated()) return res.json({ hasMembership: false });
      const userId = (req.user as any).id;
      const year = new Date().getFullYear();
      const app = await storage.getUserMembershipForYear(userId, year);
      res.json({ hasMembership: !!app });
    } catch (err) { next(err); }
  });

  app.post("/api/membership", async (req, res, next) => {
    try {
      const parsed = insertMembershipApplicationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid submission", errors: parsed.error.flatten() });
      }
      const userId = req.isAuthenticated() ? (req.user as any).id : null;
      const app = await storage.createMembershipApplication({ ...parsed.data, userId });
      res.status(201).json(app);
      (async () => {
        const memberIds = parsed.data.familyMemberIds ?? [];
        const memberSizes = parsed.data.familyMemberShirtSizes ?? [];
        const familyMembers: Array<{ name: string; shirtSize: string }> = [];
        if (parsed.data.membershipType === "family" && memberIds.length > 0) {
          for (let i = 0; i < memberIds.length; i++) {
            const u = await storage.getUser(memberIds[i]);
            const name = u ? (u.displayName || u.username) : `Member ${memberIds[i]}`;
            familyMembers.push({ name, shirtSize: memberSizes[i] ?? "" });
          }
        }
        await sendMembershipConfirmation({
          to: parsed.data.email,
          fullName: parsed.data.fullName,
          membershipType: parsed.data.membershipType ?? "single",
          shirtSize: parsed.data.shirtSize ?? "",
          familyMembers: familyMembers.length > 0 ? familyMembers : undefined,
        });
      })().catch((err) => {
        console.error("[membership] confirmation email failed:", err?.message ?? err);
      });
    } catch (err) { next(err); }
  });

  app.post("/api/admin/membership/enroll", requireAdmin, async (req, res, next) => {
    try {
      const { targetUserId, ...rest } = req.body;
      const parsed = insertMembershipApplicationSchema.safeParse(rest);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid submission", errors: parsed.error.flatten() });
      }
      if (!targetUserId) {
        return res.status(400).json({ message: "targetUserId is required" });
      }
      const app = await storage.createMembershipApplication({ ...parsed.data, userId: targetUserId });
      res.status(201).json(app);
      (async () => {
        const memberIds = parsed.data.familyMemberIds ?? [];
        const memberSizes = parsed.data.familyMemberShirtSizes ?? [];
        const familyMembers: Array<{ name: string; shirtSize: string }> = [];
        if (parsed.data.membershipType === "family" && memberIds.length > 0) {
          for (let i = 0; i < memberIds.length; i++) {
            const u = await storage.getUser(memberIds[i]);
            const name = u ? (u.displayName || u.username) : `Member ${memberIds[i]}`;
            familyMembers.push({ name, shirtSize: memberSizes[i] ?? "" });
          }
        }
        await sendMembershipConfirmation({
          to: parsed.data.email,
          fullName: parsed.data.fullName,
          membershipType: parsed.data.membershipType ?? "single",
          shirtSize: parsed.data.shirtSize ?? "",
          familyMembers: familyMembers.length > 0 ? familyMembers : undefined,
        });
      })().catch((err) => {
        console.error("[admin enroll] confirmation email failed:", err?.message ?? err);
      });
    } catch (err) { next(err); }
  });

  app.get("/api/admin/membership", requireAdmin, async (_req, res, next) => {
    try {
      const apps = await storage.getMembershipApplications();
      res.json(apps);
    } catch (err) { next(err); }
  });

  app.patch("/api/admin/membership/:id/dues-paid", requireAdmin, async (req, res, next) => {
    try {
      const { duesPaid } = req.body;
      if (typeof duesPaid !== "boolean") {
        return res.status(400).json({ message: "duesPaid must be a boolean" });
      }
      const app = await storage.updateMembershipDuesPaid(Number(req.params.id), duesPaid);
      res.json(app);
    } catch (err) { next(err); }
  });

  app.patch("/api/admin/membership/:id/status", requireAdmin, async (req, res, next) => {
    try {
      const { status } = req.body;
      if (!["pending", "approved", "rejected"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      const app = await storage.updateMembershipApplicationStatus(Number(req.params.id), status);
      res.json(app);
    } catch (err) { next(err); }
  });

  // ── Scheduled email jobs ──────────────────────────────────────────────────

  // Daily at 8:00 AM: send 24-hour league event reminders
  cron.schedule("0 8 * * *", async () => {
    try {
      const events = await storage.getEventsIn24Hours();
      if (events.length === 0) return;
      const subscribers = await storage.getUsersWithEmailPreference("emailNotifications");
      for (const event of events) {
        if (!event.date) continue;
        for (const sub of subscribers) {
          if (!sub.email) continue;
          sendLeagueEventReminder({
            to: sub.email,
            displayName: sub.displayName || sub.username,
            eventName: event.name,
            eventDate: event.date,
            leagueName: event.leagueName,
            courseName: event.courseName,
          }).catch((err) => console.error("[Email] Event reminder failed:", err.message));
        }
      }
    } catch (err: any) {
      console.error("[Cron] 24h event reminder job failed:", err.message);
    }
  });

  // Every Monday at 8:00 AM: send weekly digest
  cron.schedule("0 8 * * 1", async () => {
    try {
      const subscribers = await storage.getUsersWithEmailPreference("emailWeeklyUpdates");
      if (subscribers.length === 0) return;
      const [upcomingEvents, recentAnnouncements] = await Promise.all([
        storage.getUpcomingEvents(10),
        storage.getRecentAnnouncements(7),
      ]);
      for (const sub of subscribers) {
        if (!sub.email) continue;
        sendWeeklyDigest({
          to: sub.email,
          displayName: sub.displayName || sub.username,
          upcomingEvents: upcomingEvents.map(e => ({
            name: e.name,
            date: e.date,
            leagueName: e.leagueName,
            courseName: e.courseName,
          })),
          recentAnnouncements: recentAnnouncements.map(a => ({
            title: a.title,
            content: a.content,
          })),
        }).catch((err) => console.error("[Email] Weekly digest failed:", err.message));
      }
    } catch (err: any) {
      console.error("[Cron] Weekly digest job failed:", err.message);
    }
  });

  // === Community Marketplace Routes ===
  app.get("/api/marketplace/listings", async (req, res, next) => {
    try {
      let listings = await storage.getMarketplaceListings();
      const { category, condition, status, search, sort } = req.query;

      if (typeof category === "string" && category && category !== "all") {
        listings = listings.filter((l) => l.category === category);
      }
      if (typeof condition === "string" && condition && condition !== "all") {
        listings = listings.filter((l) => l.condition === condition);
      }
      if (typeof status === "string" && status && status !== "all") {
        if (status === "active") {
          listings = listings.filter((l) => l.status !== "sold");
        } else {
          listings = listings.filter((l) => l.status === status);
        }
      }
      if (typeof search === "string" && search.trim()) {
        const q = search.trim().toLowerCase();
        listings = listings.filter(
          (l) =>
            l.title.toLowerCase().includes(q) ||
            l.description.toLowerCase().includes(q) ||
            (l.discBrand && l.discBrand.toLowerCase().includes(q)) ||
            (l.discMoldPlastic && l.discMoldPlastic.toLowerCase().includes(q)) ||
            l.sellerName.toLowerCase().includes(q) ||
            (l.pickupLocation && l.pickupLocation.toLowerCase().includes(q))
        );
      }
      if (sort === "price_asc" || sort === "price_desc") {
        listings.sort((a, b) => compareListingPrices(a.priceCents, b.priceCents, sort === "price_asc" ? "asc" : "desc"));
      }

      res.json(listings);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/marketplace/listings/:id", async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Invalid listing ID" });
      }
      const listing = await storage.getMarketplaceListing(id);
      if (!listing) return res.status(404).json({ message: "Listing not found" });
      res.json(listing);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/marketplace/upload", requireAuth, upload.single("image"), async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image file uploaded" });
      }
      if (!req.file.mimetype.startsWith("image/")) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ message: "Only image files are allowed" });
      }
      res.json({ url: `/uploads/${req.file.filename}` });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/marketplace/listings", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const parsed = insertMarketplaceListingSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid listing data" });
      }
      const data = parsed.data;
      const apparel = resolveListingApparelFields({
        category: data.category,
        apparelSize: data.apparelSize,
        apparelMaterial: data.apparelMaterial,
        inventorySource: data.inventorySource,
        isAdmin: isAdminUser(user),
        inventorySourceProvided: data.inventorySource !== undefined,
      });
      if (apparel.error) {
        return res.status(apparel.status || 400).json({ message: apparel.error });
      }
      const priceCents = data.priceCents ?? null;
      const created = await storage.createMarketplaceListing({
        sellerId: user.id,
        title: data.title,
        description: data.description,
        priceCents,
        category: data.category,
        condition: data.condition ?? null,
        discBrand: data.discBrand || null,
        discMoldPlastic: data.discMoldPlastic || null,
        discWeightGrams: data.discWeightGrams ?? null,
        apparelSize: apparel.apparelSize,
        apparelMaterial: apparel.apparelMaterial,
        inventorySource: apparel.inventorySource,
        imageUrl: data.imageUrl || null,
        allowPickup: data.allowPickup,
        pickupLocation: data.allowPickup ? (data.pickupLocation || null) : null,
        allowShipping: data.allowShipping,
        shippingCostCents: data.allowShipping ? (data.shippingCostCents ?? null) : null,
        acceptsOffers: priceCents == null ? true : data.acceptsOffers,
        acceptsInPerson: data.acceptsInPerson,
        acceptsVenmo: data.acceptsVenmo,
        venmoHandle: data.acceptsVenmo ? (data.venmoHandle || null) : null,
        acceptsCashApp: data.acceptsCashApp,
        cashAppTag: data.acceptsCashApp ? (data.cashAppTag || null) : null,
        acceptsPaypal: data.acceptsPaypal,
        paypalHandle: data.acceptsPaypal ? (data.paypalHandle || null) : null,
        acceptsZelle: data.acceptsZelle,
        zelleInfo: data.acceptsZelle ? (data.zelleInfo || null) : null,
      });
      const enriched = await storage.getMarketplaceListing(created.id);
      res.status(201).json(enriched);
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/marketplace/listings/:id", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Invalid listing ID" });
      }
      const existing = await storage.getMarketplaceListing(id);
      if (!existing) return res.status(404).json({ message: "Listing not found" });

      const canAdminEdit = isAdminUser(user);
      if (existing.sellerId !== user.id && !canAdminEdit) {
        return res.status(403).json({ message: "You do not have permission to edit this listing" });
      }

      const parsed = updateMarketplaceListingSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid update data" });
      }
      const data = parsed.data;

      const nextAllowPickup = data.allowPickup ?? existing.allowPickup;
      const nextAllowShipping = data.allowShipping ?? existing.allowShipping;
      if (!nextAllowPickup && !nextAllowShipping) {
        return res.status(400).json({ message: "Select at least one fulfillment option (Local Pickup or Shipping)" });
      }

      const nextInPerson = data.acceptsInPerson ?? existing.acceptsInPerson;
      const nextVenmo = data.acceptsVenmo ?? existing.acceptsVenmo;
      const nextCashApp = data.acceptsCashApp ?? existing.acceptsCashApp;
      const nextPaypal = data.acceptsPaypal ?? existing.acceptsPaypal;
      const nextZelle = data.acceptsZelle ?? existing.acceptsZelle;
      const nextVenmoHandle = data.venmoHandle !== undefined ? data.venmoHandle : existing.venmoHandle;
      const nextCashAppTag = data.cashAppTag !== undefined ? data.cashAppTag : existing.cashAppTag;
      const nextPaypalHandle = data.paypalHandle !== undefined ? data.paypalHandle : existing.paypalHandle;
      const nextZelleInfo = data.zelleInfo !== undefined ? data.zelleInfo : existing.zelleInfo;

      if (!nextInPerson && !nextVenmo && !nextCashApp && !nextPaypal && !nextZelle) {
        return res.status(400).json({ message: "Select at least one accepted payment method" });
      }
      if (nextVenmo && (!nextVenmoHandle || !nextVenmoHandle.trim())) {
        return res.status(400).json({ message: "Enter your Venmo handle when Venmo is enabled" });
      }
      if (nextCashApp && (!nextCashAppTag || !nextCashAppTag.trim())) {
        return res.status(400).json({ message: "Enter your Cash App $cashtag when Cash App is enabled" });
      }
      if (nextPaypal && (!nextPaypalHandle || !nextPaypalHandle.trim())) {
        return res.status(400).json({ message: "Enter your PayPal.me link or email when PayPal is enabled" });
      }
      if (nextZelle && (!nextZelleInfo || !nextZelleInfo.trim())) {
        return res.status(400).json({ message: "Enter your Zelle email or phone when Zelle is enabled" });
      }

      const nextPickupLocation =
        data.pickupLocation !== undefined ? data.pickupLocation : existing.pickupLocation;
      const nextShippingCostCents =
        data.shippingCostCents !== undefined ? data.shippingCostCents : existing.shippingCostCents;
      const nextPriceCents = data.priceCents !== undefined ? data.priceCents : existing.priceCents;
      const nextAcceptsOffers =
        nextPriceCents == null ? true : (data.acceptsOffers !== undefined ? data.acceptsOffers : existing.acceptsOffers);
      const nextCategory = data.category !== undefined ? data.category : existing.category;
      const apparel = resolveListingApparelFields({
        category: nextCategory,
        apparelSize: data.apparelSize !== undefined ? data.apparelSize : existing.apparelSize,
        apparelMaterial: data.apparelMaterial !== undefined ? data.apparelMaterial : existing.apparelMaterial,
        inventorySource: data.inventorySource !== undefined ? data.inventorySource : existing.inventorySource,
        isAdmin: canAdminEdit,
        inventorySourceProvided: data.inventorySource !== undefined,
      });
      if (apparel.error) {
        return res.status(apparel.status || 400).json({ message: apparel.error });
      }

      await storage.updateMarketplaceListing(id, {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.priceCents !== undefined && { priceCents: data.priceCents }),
        ...(data.category !== undefined && { category: data.category }),
        ...(data.condition !== undefined && { condition: data.condition }),
        ...(data.status !== undefined && { status: data.status }),
        ...(data.discBrand !== undefined && { discBrand: data.discBrand || null }),
        ...(data.discMoldPlastic !== undefined && { discMoldPlastic: data.discMoldPlastic || null }),
        ...(data.discWeightGrams !== undefined && { discWeightGrams: data.discWeightGrams ?? null }),
        apparelSize: apparel.apparelSize,
        apparelMaterial: apparel.apparelMaterial,
        inventorySource: apparel.inventorySource,
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl || null }),
        acceptsOffers: nextAcceptsOffers,
        allowPickup: nextAllowPickup,
        pickupLocation: nextAllowPickup ? (nextPickupLocation || null) : null,
        allowShipping: nextAllowShipping,
        shippingCostCents: nextAllowShipping ? (nextShippingCostCents ?? null) : null,
        acceptsInPerson: nextInPerson,
        acceptsVenmo: nextVenmo,
        venmoHandle: nextVenmo ? (nextVenmoHandle || null) : null,
        acceptsCashApp: nextCashApp,
        cashAppTag: nextCashApp ? (nextCashAppTag || null) : null,
        acceptsPaypal: nextPaypal,
        paypalHandle: nextPaypal ? (nextPaypalHandle || null) : null,
        acceptsZelle: nextZelle,
        zelleInfo: nextZelle ? (nextZelleInfo || null) : null,
      });

      const updated = await storage.getMarketplaceListing(id);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/marketplace/listings/:id", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Invalid listing ID" });
      }
      const existing = await storage.getMarketplaceListing(id);
      if (!existing) return res.status(404).json({ message: "Listing not found" });

      const isAdminUser = user.role === "admin" || user.role === "superadmin";
      if (existing.sellerId !== user.id && !isAdminUser) {
        return res.status(403).json({ message: "You do not have permission to delete this listing" });
      }

      await storage.deleteMarketplaceListing(id);
      res.json({ message: "Listing deleted" });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/marketplace/my-listings", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const listings = await storage.getMarketplaceListingsBySeller(user.id);
      res.json(listings);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/marketplace/listings/:id/requests", requireAuth, async (req, res, next) => {
    try {
      const listingId = Number(req.params.id);
      if (!Number.isInteger(listingId) || listingId <= 0) {
        return res.status(400).json({ message: "Invalid listing ID" });
      }
      const listing = await storage.getMarketplaceListing(listingId);
      if (!listing) return res.status(404).json({ message: "Listing not found" });
      if (listing.status === "sold") {
        return res.status(400).json({ message: "This item has already been sold" });
      }
      if (listing.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE) {
        const remaining = await storage.getShirtInventoryTotalQuantity();
        if (remaining <= 0) {
          return res.status(400).json({ message: "This item is currently out of stock" });
        }
      }

      const user = req.user as any;
      if (user.id === listing.sellerId) {
        return res.status(400).json({ message: "You cannot submit an offer or order on your own listing" });
      }

      const parsed = insertMarketplaceRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid request data" });
      }
      const data = parsed.data;

      if (listing.priceCents == null && data.requestType !== "offer") {
        return res.status(400).json({ message: "This listing has no set price. Please make an offer." });
      }
      if (data.requestType === "offer" && !listing.acceptsOffers) {
        return res.status(400).json({ message: "This listing is firm at asking price and does not accept offers" });
      }
      if (data.requestType === "offer" && data.offerAmountCents === undefined) {
        return res.status(400).json({ message: "Enter your offer amount" });
      }

      if (data.fulfillmentMethod === "pickup" && !listing.allowPickup) {
        return res.status(400).json({ message: "Local pickup is not available for this listing" });
      }
      if (data.fulfillmentMethod === "shipping" && !listing.allowShipping) {
        return res.status(400).json({ message: "Shipping is not available for this listing" });
      }

      if (
        (data.paymentMethod === "in_person" && !listing.acceptsInPerson) ||
        (data.paymentMethod === "venmo" && !listing.acceptsVenmo) ||
        (data.paymentMethod === "cash_app" && !listing.acceptsCashApp) ||
        (data.paymentMethod === "paypal" && !listing.acceptsPaypal) ||
        (data.paymentMethod === "zelle" && !listing.acceptsZelle)
      ) {
        return res.status(400).json({ message: "The seller does not accept the selected payment method for this item" });
      }

      const offerAmountCents =
        data.requestType === "offer" ? data.offerAmountCents! : listing.priceCents!;
      const shippingCostCents =
        data.fulfillmentMethod === "shipping" ? (listing.shippingCostCents ?? 0) : 0;

      let selectedSize = emptyToNull(data.selectedSize);
      let selectedMaterial = emptyToNull(data.selectedMaterial);
      if (listing.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE) {
        if (!selectedMaterial || !selectedSize) {
          return res.status(400).json({ message: "Select a material and size before submitting" });
        }
        const variant = await storage.getShirtInventoryVariant(selectedMaterial, selectedSize);
        if (!variant || variant.quantity <= 0) {
          return res.status(400).json({ message: "The selected material and size are currently out of stock" });
        }
      } else if (listing.category === "Apparel") {
        selectedSize = selectedSize || emptyToNull(listing.apparelSize);
        selectedMaterial = selectedMaterial || emptyToNull(listing.apparelMaterial);
      } else {
        selectedSize = null;
        selectedMaterial = null;
      }

      const created = await storage.createMarketplaceRequest({
        listingId,
        buyerId: user.id,
        buyerName: data.buyerName,
        buyerEmail: data.buyerEmail,
        buyerPhone: data.buyerPhone || null,
        requestType: data.requestType,
        offerAmountCents,
        shippingCostCents,
        fulfillmentMethod: data.fulfillmentMethod,
        shippingName: data.fulfillmentMethod === "shipping" ? (data.shippingName || null) : null,
        shippingAddress: data.fulfillmentMethod === "shipping" ? (data.shippingAddress || null) : null,
        paymentMethod: data.paymentMethod,
        message: data.message || null,
        selectedSize,
        selectedMaterial,
        lastOfferBy: "buyer",
      });

      const priceStr = `$${(offerAmountCents / 100).toFixed(2)}`;
      const shipStr =
        data.fulfillmentMethod === "shipping"
          ? shippingCostCents > 0
            ? ` + $${(shippingCostCents / 100).toFixed(2)} shipping`
            : listing.shippingCostCents === 0
              ? " (Free shipping)"
              : " (Shipping)"
          : " (Local pickup)";
      const variantLabel = formatVariantLabel(selectedMaterial, selectedSize);
      const variantStr = variantLabel ? ` Selected: ${variantLabel}.` : "";
      const summary =
        data.requestType === "offer"
          ? `Submitted an offer of ${priceStr}${shipStr}.${variantStr}${data.message ? `\n"${data.message}"` : ""}`
          : `Requested to buy at asking price (${priceStr}${shipStr}).${variantStr}${data.message ? `\n"${data.message}"` : ""}`;

      await storage.createMarketplaceRequestMessage({
        requestId: created.id,
        senderId: user.id,
        body: summary,
        messageType: "offer",
      });

      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/marketplace/requests/incoming", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const requests = await storage.getMarketplaceRequestsForSeller(user.id);
      res.json(requests);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/marketplace/requests/outgoing", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const requests = await storage.getMarketplaceRequestsByBuyer(user.id);
      res.json(requests);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/marketplace/requests/:id/action", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Invalid request ID" });
      }

      const existing = await storage.getMarketplaceRequest(id);
      if (!existing) return res.status(404).json({ message: "Offer/order not found" });

      const isSeller = existing.listingSellerId === user.id;
      const isBuyer = existing.request.buyerId === user.id;
      const isAdminUser = user.role === "admin" || user.role === "superadmin";

      if (!isSeller && !isBuyer && !isAdminUser) {
        return res.status(403).json({ message: "You do not have access to this offer" });
      }

      const parsed = marketplaceRequestActionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid action" });
      }

      const { action, counterAmountCents, note } = parsed.data;
      const current = existing.request;
      const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

      if (action === "accept") {
        if (current.status !== "pending" && current.status !== "countered") {
          return res.status(400).json({ message: "This offer can no longer be accepted" });
        }
        if (current.lastOfferBy === "buyer" && !isSeller && !isAdminUser) {
          return res.status(403).json({ message: "Waiting on the seller to respond to your offer" });
        }
        if (current.lastOfferBy === "seller" && !isBuyer && !isAdminUser) {
          return res.status(403).json({ message: "Waiting on the buyer to respond to your counter-offer" });
        }

        const updated = await storage.updateMarketplaceRequest(id, { status: "accepted" });
        if (existing.listingStatus !== "sold" && existing.listingInventorySource !== CLUB_SHIRT_INVENTORY_SOURCE) {
          await storage.updateMarketplaceListing(current.listingId, { status: "pending" });
        }
        const shipPart =
          current.fulfillmentMethod === "shipping" && current.shippingCostCents > 0
            ? ` + ${fmt(current.shippingCostCents)} shipping`
            : "";
        await storage.createMarketplaceRequestMessage({
          requestId: id,
          senderId: user.id,
          body: `Accepted at ${fmt(current.offerAmountCents)}${shipPart}. Listing is now Pending — coordinate payment and handoff below!`,
          messageType: "system",
        });
        return res.json(updated);
      }

      if (action === "counter") {
        if (current.status !== "pending" && current.status !== "countered") {
          return res.status(400).json({ message: "This offer can no longer be countered" });
        }
        if (counterAmountCents === undefined) {
          return res.status(400).json({ message: "Enter a counter-offer amount" });
        }
        if (current.lastOfferBy === "buyer" && !isSeller && !isAdminUser) {
          return res.status(403).json({ message: "Waiting on the seller to respond first" });
        }
        if (current.lastOfferBy === "seller" && !isBuyer && !isAdminUser) {
          return res.status(403).json({ message: "Waiting on the buyer to respond first" });
        }

        const nextLastOfferBy = isSeller ? "seller" : "buyer";
        const updated = await storage.updateMarketplaceRequest(id, {
          status: "countered",
          offerAmountCents: counterAmountCents,
          lastOfferBy: nextLastOfferBy,
          counterNote: note || null,
        });
        await storage.createMarketplaceRequestMessage({
          requestId: id,
          senderId: user.id,
          body: `Sent a counter-offer of ${fmt(counterAmountCents)}.${note ? `\n"${note}"` : ""}`,
          messageType: "counter",
        });
        return res.json(updated);
      }

      if (action === "decline") {
        if (!isSeller && !isAdminUser) {
          return res.status(403).json({ message: "Only the seller can decline an offer" });
        }
        if (current.status !== "pending" && current.status !== "countered") {
          return res.status(400).json({ message: "This offer cannot be declined in its current state" });
        }
        const updated = await storage.updateMarketplaceRequest(id, { status: "declined" });
        await storage.createMarketplaceRequestMessage({
          requestId: id,
          senderId: user.id,
          body: `Declined the offer.${note ? `\n"${note}"` : ""}`,
          messageType: "system",
        });
        return res.json(updated);
      }

      if (action === "withdraw") {
        if (!isBuyer && !isAdminUser) {
          return res.status(403).json({ message: "Only the buyer can withdraw their offer" });
        }
        if (current.status !== "pending" && current.status !== "countered" && current.status !== "accepted") {
          return res.status(400).json({ message: "This offer cannot be withdrawn" });
        }
        const updated = await storage.updateMarketplaceRequest(id, { status: "withdrawn" });
        if (existing.listingStatus === "pending" && existing.listingInventorySource !== CLUB_SHIRT_INVENTORY_SOURCE) {
          const hasOther = await storage.hasOtherAcceptedMarketplaceRequests(current.listingId, id);
          if (!hasOther) {
            await storage.updateMarketplaceListing(current.listingId, { status: "available" });
          }
        }
        await storage.createMarketplaceRequestMessage({
          requestId: id,
          senderId: user.id,
          body: `Withdrew the offer.${note ? `\n"${note}"` : ""}`,
          messageType: "system",
        });
        return res.json(updated);
      }

      if (action === "complete") {
        if (!isSeller && !isAdminUser) {
          return res.status(403).json({ message: "Only the seller can mark an order completed" });
        }
        const wasCompleted = current.status === "completed";
        const updated = await storage.updateMarketplaceRequest(id, { status: "completed" });
        if (existing.listingInventorySource === CLUB_SHIRT_INVENTORY_SOURCE) {
          if (!wasCompleted) {
            const material = emptyToNull(current.selectedMaterial);
            const size = emptyToNull(current.selectedSize);
            if (material && size) {
              await storage.decrementShirtInventory(material, size);
            }
          }
          const remaining = await storage.getShirtInventoryTotalQuantity();
          await storage.updateMarketplaceListing(current.listingId, {
            status: remaining <= 0 ? "sold" : "available",
          });
          await storage.createMarketplaceRequestMessage({
            requestId: id,
            senderId: user.id,
            body:
              remaining <= 0
                ? "Marked the item Sold / Completed. Club shirt inventory is now sold out. Thanks for using the CVDGA Marketplace!"
                : "Marked the item Sold / Completed. Remaining club shirt inventory is still available. Thanks for using the CVDGA Marketplace!",
            messageType: "system",
          });
        } else {
          await storage.updateMarketplaceListing(current.listingId, { status: "sold" });
          await storage.createMarketplaceRequestMessage({
            requestId: id,
            senderId: user.id,
            body: "Marked the item Sold / Completed. Thanks for using the CVDGA Marketplace!",
            messageType: "system",
          });
        }
        return res.json(updated);
      }

      if (action === "reopen") {
        if (!isSeller && !isAdminUser) {
          return res.status(403).json({ message: "Only the seller can reopen a listing" });
        }
        const updated = await storage.updateMarketplaceRequest(id, { status: "declined" });
        if (existing.listingInventorySource === CLUB_SHIRT_INVENTORY_SOURCE) {
          const remaining = await storage.getShirtInventoryTotalQuantity();
          await storage.updateMarketplaceListing(current.listingId, {
            status: remaining <= 0 ? "sold" : "available",
          });
        } else {
          await storage.updateMarketplaceListing(current.listingId, { status: "available" });
        }
        await storage.createMarketplaceRequestMessage({
          requestId: id,
          senderId: user.id,
          body: `Reopened listing to Available.${note ? `\n"${note}"` : ""}`,
          messageType: "system",
        });
        return res.json(updated);
      }

      return res.status(400).json({ message: "Unsupported action" });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/marketplace/requests/:id/messages", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Invalid request ID" });
      }
      const existing = await storage.getMarketplaceRequest(id);
      if (!existing) return res.status(404).json({ message: "Offer/order not found" });

      const isSeller = existing.listingSellerId === user.id;
      const isBuyer = existing.request.buyerId === user.id;
      const isAdminUser = user.role === "admin" || user.role === "superadmin";
      if (!isSeller && !isBuyer && !isAdminUser) {
        return res.status(403).json({ message: "You do not have permission to view these messages" });
      }

      const messages = await storage.getMarketplaceRequestMessages(
        id,
        existing.listingSellerId,
        existing.request.buyerId
      );
      res.json(messages);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/marketplace/requests/:id/messages", requireAuth, async (req, res, next) => {
    try {
      const user = req.user as any;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Invalid request ID" });
      }
      const existing = await storage.getMarketplaceRequest(id);
      if (!existing) return res.status(404).json({ message: "Offer/order not found" });

      const isSeller = existing.listingSellerId === user.id;
      const isBuyer = existing.request.buyerId === user.id;
      const isAdminUser = user.role === "admin" || user.role === "superadmin";
      if (!isSeller && !isBuyer && !isAdminUser) {
        return res.status(403).json({ message: "You do not have permission to message on this offer" });
      }

      const parsed = insertMarketplaceRequestMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid message" });
      }

      const created = await storage.createMarketplaceRequestMessage({
        requestId: id,
        senderId: user.id,
        body: parsed.data.body,
        messageType: "chat",
      });

      res.status(201).json({
        ...created,
        senderName: user.displayName || user.username,
        senderUsername: user.username,
        senderRole: isSeller ? "seller" : isBuyer ? "buyer" : "admin",
      });
    } catch (err) {
      next(err);
    }
  });

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: "File too large. Maximum size is 50MB." });
      }
      if (err.code === "LIMIT_FILE_COUNT") {
        return res.status(400).json({ message: "Too many files. Maximum is 10." });
      }
      return res.status(400).json({ message: err.message });
    }
    if (err?.message === "Only image and video files are allowed") {
      return res.status(400).json({ message: err.message });
    }
    next(err);
  });

  return httpServer;
}
